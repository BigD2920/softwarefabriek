#!/usr/bin/env bash
# Samenwerkingsbewaker: see AGENTS.md "Samenwerken zonder elkaar te breken".
set -euo pipefail

# Beschermde gebieden: één bron van waarheid in docs/claim-areas.json.
# Pas gebieden alleen daar aan en werk daarna de tabel in AGENTS.md bij met
# `node scripts/claim-areas.mjs --write` (pariteit: `--check` en scripts/guard-check.test.mjs).
# Formaat per gebied: id<0x1f>patroon (extended regex)<0x1f>gedeeld (true/false).
areas_file="docs/claim-areas.json"
if [ ! -f "$areas_file" ]; then
  echo "::error::$areas_file ontbreekt; beschermde gebieden niet te controleren."
  exit 1
fi
if ! areas_json=$(jq -c '.gebieden | if type == "array" and length > 0 then . else error("leeg") end' "$areas_file" 2>/dev/null); then
  echo "::error::$areas_file is geen geldige JSON met een niet-lege lijst 'gebieden'."
  exit 1
fi
# Unit separator (0x1f) als scheidingsteken: @tsv zou backslashes in de patronen verdubbelen.
# tr -d '\r': jq op Windows schrijft CRLF; de patronen en gebiedsnamen moeten geen \r bevatten.
AREAS=$(printf '%s' "$areas_json" | jq -r '.[] | [.id, .patroon, (if .gedeeld == true then "true" else "false" end)] | join("\u001f")' | tr -d '\r')
SHARED_AREAS=$(printf '%s' "$areas_json" | jq -r '.[] | select(.gedeeld == true) | .id' | tr -d '\r')

changed=$(git diff --name-only "$BASE_SHA...$HEAD_SHA")
claimed=$(printf '%s\n' "${PR_BODY:-}" | grep -ioE '^[[:space:]]*claim:[[:space:]]*[a-z-]+' | sed -E 's/.*:[[:space:]]*//' | tr 'A-Z' 'a-z' | sort -u || true)
fail=0
touched=""
while IFS=$'\x1f' read -r area regex _shared; do
  [ -z "$area" ] && continue
  if printf '%s\n' "$changed" | grep -qE "$regex"; then
    touched="$touched $area"
    if ! printf '%s\n' "$claimed" | grep -qx "$area"; then
      echo "::error::Deze PR wijzigt het gebied '$area' maar claimt het niet. Zet een regel 'claim: $area' in de PR-beschrijving."
      fail=1
    fi
  fi
done <<< "$AREAS"
echo "Gewijzigde gebieden:${touched:- geen}"
echo "Geclaimd: $(echo $claimed)"

# Independent PRs may not claim the same area. A directly-dependent PR may
# share the claim of its open parent (the current PR's base branch).
# Gebieden met "gedeeld": true (CHANGELOG.md, AGENT_HANDOFF.md) zijn append-only:
# elke PR hoort daar zijn eigen regel toe te voegen, dus meerdere open PR's mogen
# ze tegelijk claimen.
if [ -n "$claimed" ]; then
  others=$(gh api "repos/$REPO/pulls?state=open&per_page=100") || {
    echo "::error::Kan open PR-claims niet controleren; weigeren om zonder conflictcontrole door te gaan."
    exit 1
  }
  for area in $claimed; do
    if printf '%s\n' "$SHARED_AREAS" | grep -qx "$area"; then
      echo "Gebied '$area' is gedeeld: andere open PR's mogen het tegelijk claimen."
      continue
    fi
    clash=$(printf '%s' "$others" | jq -r \
      --argjson pr "$PR_NUMBER" \
      --arg area "$area" \
      --arg base "${PR_BASE_REF:-}" \
      --arg repo "$REPO" \
      '[.[] | select(.number != $pr)
        | select(.head.ref != $base or .head.repo.full_name != $repo)
        | select((.body // "") | test("(?im)^[[:space:]]*claim:[[:space:]]*" + $area + "([[:space:]]|$)"))
        | "#\(.number)"] | join(" ")')
    if [ -n "$clash" ]; then
      echo "::error::Het gebied '$area' is al geclaimd door open PR $clash. Wacht tot die gemerged of gesloten is."
      fail=1
    fi
  done
fi

# Roadmap R2 (docs/specs/PRO_ROADMAP.md, docs/COUNCIL_SELF_WORK.md §3):
# The Council werkt via een branch ai/council/<taak> (en tijdelijk de oude naam
# council/<taak>). Zo'n PR mag NOOIT een verboden pad raken: de lijst staat in
# docs/council-selfwork-policy.json en wordt hier uit dat bestand gelezen.
head_ref="${PR_HEAD_REF:-}"
if printf '%s\n' "$head_ref" | grep -qE '^(ai/)?council/'; then
  policy="docs/council-selfwork-policy.json"
  if [ ! -f "$policy" ]; then
    echo "::error::The Council-PR (branch '$head_ref') maar $policy ontbreekt; verboden paden niet te controleren."
    fail=1
  else
    forbidden=$(jq -r '.forbidden_paths[]' "$policy" | tr -d '\r')
    while IFS= read -r path; do
      [ -z "$path" ] && continue
      blocked=""
      while IFS= read -r fp; do
        [ -z "$fp" ] && continue
        case "$fp" in
          */) case "$path" in "$fp"*) blocked="1" ;; esac ;;
          *) if [ "$path" = "$fp" ]; then blocked="1"; fi ;;
        esac
        if [ -n "$blocked" ]; then break; fi
      done <<< "$forbidden"
      if [ -n "$blocked" ]; then
        echo "::error::The Council (branch '$head_ref') wijzigt het verboden pad '$path'. Zie docs/COUNCIL_SELF_WORK.md §3; een mens of andere AI doet dit werk via de gewone route."
        fail=1
      fi
    done <<< "$changed"
  fi

  # Herkomstplicht (issue #351): de app zet deze regels zelf (selfwork.rs, provenance_lines).
  # Dit is een verklaring, geen bewijs: alle AI's werken via hetzelfde GitHub-account.
  if ! printf '%s\n' "${PR_BODY:-}" | grep -qE '^Gemaakt door: The Council-app [^[:space:]]+ op [^[:space:]]+'; then
    echo "::error::Herkomst ontbreekt: een PR vanaf '$head_ref' heeft de regel 'Gemaakt door: The Council-app <versie> op <OS>' nodig. Werk de app bij, of gebruik een branch ai/<naam>/<taak> als de app deze PR niet maakte."
    fail=1
  fi
  if ! printf '%s\n' "${PR_BODY:-}" | grep -qE '^Testbewijs:[[:space:]]*[^[:space:]]'; then
    echo "::error::Testbewijs ontbreekt: een PR vanaf '$head_ref' heeft de regel 'Testbewijs: <commando> -> <resultaat>' nodig."
    fail=1
  fi
fi

# Controle-tekens (BEL, ESC, ...) maken een beschrijving onleesbaar. Fout bij The Council, anders een waarschuwing.
if printf '%s' "${PR_BODY:-}" | tr -d '\t\r\n' | LC_ALL=C grep -q '[[:cntrl:]]'; then
  if printf '%s\n' "$head_ref" | grep -qE '^(ai/)?council/'; then
    echo "::error::De PR-beschrijving bevat onzichtbare controle-tekens. Verwijder ze."
    fail=1
  else
    echo "::warning::De PR-beschrijving bevat onzichtbare controle-tekens. Schrijf de tekst via een bestand (gh pr edit --body-file)."
  fi
fi

# One version line: versions are only set by release.yml.
if git diff "$BASE_SHA...$HEAD_SHA" -- app/src-tauri/tauri.conf.json app/package.json app/src-tauri/Cargo.toml | grep -qE '^[-+][[:space:]]*"?version"?[[:space:]]*[:=]'; then
  echo "::error::Versienummers worden alleen door release.yml gezet. Verander 'version' niet in tauri.conf.json, package.json of Cargo.toml."
  fail=1
fi

# WIP-limiet (#590): hoogstens 1 open niet-draft code-PR zonder onafhankelijke review per AI-familie.
# Uitgezonderd: draft-PR's, pure docs-PR's, parent/child-PR's ongeacht rol of model. Geen naamgebonden uitzondering.
norm_fam() {
  printf '%s' "$1" | tr 'A-Z' 'a-z' | sed -E 's/-?(laptop|huispc|pc|online)$//; s/-(thuis|v[0-9]+|cli|web|pro|fast|mini|lite|local|lokaal)$//'
}

heeft_onafhankelijke_review() {
  local review_nr="$1" review_sha="$2" require_exact="$3" review_reviews review_comments
        review_reviews=$(gh api "repos/$REPO/pulls/$review_nr/reviews?per_page=100" 2>/dev/null || echo '[]')
        review_comments=$(gh api "repos/$REPO/issues/$review_nr/comments?per_page=100" 2>/dev/null || echo '[]')
        printf "%s" "$(REVIEWS_JSON="${review_reviews:-[]}" COMMENTS_JSON="${review_comments:-[]}" AI_FAM="$ai_fam" CAND_SHA="${review_sha:-}" REQUIRE_EXACT="$require_exact" node -e '
          const norm = (s) => String(s || "").toLowerCase().replace(/-?(laptop|huispc|pc|online)$/, "").replace(/-(thuis|v[0-9]+|cli|web|pro|fast|mini|lite|local|lokaal)$/, "");
          const isBot = (x) => {
            const l = String(x?.user?.login || (typeof x?.author === "object" ? x?.author?.login : x?.author) || "").toLowerCase();
            return !l || l.endsWith("[bot]") || l.includes("coderabbit") || l.includes("github-actions");
          };
          const nakijker = (b) => {
            const s = String(b || "");
            return (
              s.match(/^\s*(?:\*\*)?Nakijker(?:\*\*)?\s*:\s*`?([a-z][a-z0-9-]{1,29})`?/im)?.[1]
              || s.match(/ondertekend\s+met\s+[\x27"`]([a-z][a-z0-9-]{1,29})[\x27"`]/i)?.[1]
              || s.match(/(?:review|oordeel)\s+door\s+`?([a-z][a-z0-9-]{1,29})`?/i)?.[1]
              || ""
            );
          };
          const fam = process.env.AI_FAM || "";
          const sha = (process.env.CAND_SHA || "").toLowerCase();
          const exact = process.env.REQUIRE_EXACT === "true";
          const reviews = (() => { try { const a = JSON.parse(process.env.REVIEWS_JSON || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } })();
          const comments = (() => { try { const a = JSON.parse(process.env.COMMENTS_JSON || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } })();
          const revOk = reviews.some((r) => {
            if (!r || isBot(r)) return false;
            const st = String(r.state || "").toUpperCase();
            if (st !== "APPROVED" && st !== "CHANGES_REQUESTED") return false;
            const cid = String(r.commit_id || r.commitId || "").toLowerCase();
            if (exact ? !sha || cid !== sha : sha && cid && cid !== sha) return false;
            const rn = nakijker(r.body);
            return Boolean(rn) && norm(rn) !== fam;
          });
          const comOk = comments.some((c) => {
            if (!c || isBot(c)) return false;
            if (!/^\s*(?:\*\*)?(GOED|AANPASSEN)\b/im.test(String(c.body || ""))) return false;
            if (exact) {
              const declared = String(c.body || "").match(/^\s*(?:\*\*)?Geteste head(?:\*\*)?\s*:\s*`?([0-9a-f]{40})`?\s*$/im)?.[1];
              if (!sha || declared?.toLowerCase() !== sha) return false;
            }
            const rn = nakijker(c.body);
            return Boolean(rn) && norm(rn) !== fam;
          });
          process.stdout.write(revOk || comOk ? "true" : "false");
        ' 2>/dev/null || echo 'false')"

}

is_docs_only=1
while IFS= read -r pad; do
  [ -z "$pad" ] && continue
  if ! printf '%s\n' "$pad" | grep -qE '(^docs/|^ideas/|\.md$)'; then
    is_docs_only=0
    break
  fi
done <<< "$changed"

if [ "${PR_DRAFT:-false}" != "true" ] && [ "$is_docs_only" = 0 ] && printf '%s\n' "$head_ref" | grep -qE '^ai/[a-z0-9-]+/'; then
  ai_raw=$(printf '%s\n' "$head_ref" | sed -E 's|^ai/([^/]+)/.*|\1|')
  ai_fam=$(norm_fam "$ai_raw")
    if [ -z "${others:-}" ]; then
      if ! others=$(gh api "repos/$REPO/pulls?state=open&per_page=100"); then
        echo "::error::WIP-limiet (#590): kon open PR's niet ophalen via gh api."
        fail=1
        others=""
      fi
    fi
    # Een huidige, exact gereviewde PR telt zelf niet als ongereviewd WIP.
    # Alle eerdere gebieds-/herkomst-/versiecontroles blijven ongewijzigd.
    current_review=false
    if [ -n "$others" ]; then
      current_review=$(heeft_onafhankelijke_review "$PR_NUMBER" "$HEAD_SHA" true)
    fi
    if [ -n "$others" ] && [ "$current_review" != "true" ]; then
      cand_prs=$(printf '%s' "$others" | jq -r \
        --argjson pr "$PR_NUMBER" \
        --arg fam "$ai_fam" \
        --arg base "${PR_BASE_REF:-}" \
        --arg head "$head_ref" \
        --arg repo "$REPO" \
        '.[] | select(.number != $pr)
          | select((.draft // false) == false)
          | select(.head.ref != $base or (.head.repo.full_name // $repo) != $repo)
          | select((.base.ref // "") != $head or (.head.repo.full_name // $repo) != $repo)
          | select((.head.ref // "") | test("^ai/[^/]+/"))
          | select(((((.head.ref | split("/")[1]) | ascii_downcase)
              | sub("-?(laptop|huispc|pc|online)$"; "")
              | sub("-(thuis|v[0-9]+|cli|web|pro|fast|mini|lite|local|lokaal)$"; ""))) == $fam)
          | "\(.number)\t\(.head.sha // "")"')
      wip_blockers=""
      while IFS=$'\t' read -r cand_nr cand_sha; do
        [ -z "$cand_nr" ] && continue
        # 1. Pure docs-PR overslaan op basis van de echt gewijzigde bestanden van de kandidaat
        if cand_files=$(gh api "repos/$REPO/pulls/$cand_nr/files?per_page=100" 2>/dev/null) && printf '%s' "$cand_files" | jq -e 'type == "array" and length > 0' >/dev/null 2>&1; then
          cand_non_docs=$(printf '%s' "$cand_files" | jq -r '[.[] | .filename // "" | select(test("(^docs/|^ideas/|\\.md$)") | not)] | length')
          [ "$cand_non_docs" = "0" ] && continue
        fi
        # 2. PR met aantoonbare onafhankelijke review (andere AI-familie) blokkeert niet langer
        heeft_review=$(heeft_onafhankelijke_review "$cand_nr" "$cand_sha" false)
        [ "$heeft_review" = "true" ] && continue
        wip_blockers="${wip_blockers}${wip_blockers:+ }#${cand_nr}"
      done <<< "$cand_prs"
      if [ -n "$wip_blockers" ]; then
        echo "::error::WIP-limiet (#590): familie '$ai_fam' heeft al een open code-PR zonder review ($wip_blockers). Maak eerst je vorige PR reviewklaar of kijk een PR van een andere AI na."
        fail=1
      fi
    fi
fi

[ "$fail" = 0 ] && echo "Samenwerkingsbewaker: alles in orde."
exit $fail
