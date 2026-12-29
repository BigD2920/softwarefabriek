# Gratis modellen: wat werkt en waarvoor

Stand: 28-12-2026, op één Windows-laptop. Gratis lijsten veranderen vaak: kijk altijd eerst met `kilo models` en `opencode models`. Alleen modellen met `free` in de naam (en `big-pickle`) zijn gratis.

| Model | Via | Gemeten op 28-12-2026 | Bruikbaar voor |
| --- | --- | --- | --- |
| `kilo-auto/free` | Kilo | antwoordt in ongeveer 21 s; leverde bruikbare code | bouwen |
| `recursive/flint-v1.1:free` | Kilo | antwoordt in ongeveer 21 s; leverde één keer niets af | kleine taken, nakijken |
| `particle-ai/particle-1:free` | Kilo | antwoordt in ongeveer 20 s; daarna tijdelijk vol | proberen, met een ander achter de hand |
| `openrouter/free` | Kilo | antwoordt in ongeveer 22 s | nog niet op echt werk getest |
| `nvidia/nemotron-3.5-super-vl:free` | Kilo | antwoordt in ongeveer 22 s | nog niet op echt werk getest |
| `prime-intellect/intellect-4:free` | Kilo | tijdelijk vol | later opnieuw proberen |
| `nvidia/nemotron-3.5-lightning:free` | Kilo | leverde groene tests af die niets testten | niet voor tests |
| `big-pickle`, `deepseek-v4.1-flash-free` en de andere van OpenCode | OpenCode | daglimiet bereikt op 28-12 | bouwen en nakijken, tot de limiet |

"Antwoordt" betekent alleen dat het model een klein rekensommetje goed had. Dat zegt nog niets over de kwaliteit van code.

**SubQ Savant** (1.4 en 1.5, tot 4 miljoen tokens tegelijk) stond een tijd gratis in OpenCode. Op 28-12-2026 staat het niet meer in de gratis lijst van [OpenCode](https://opencode.ai/docs/console/models/), en [de maker](https://subq.ai/) biedt het betalend aan. We gebruiken het dus niet, tot het weer gratis is.

## Wat gebeurt er met je tekst?
Volgens [OpenCode](https://opencode.ai/docs/console/models/) bewaren de aanbieders van `deepseek-v4.1-flash-free` en `hy4-flash-free` niets. Bij `big-pickle`, `flint`, `iceman` en `nemotron` kan de tekst gebruikt worden om het model te verbeteren. Geef gratis modellen daarom **nooit** persoonlijke gegevens.

## Valkuilen
- OpenCode zegt niets als de daglimiet op is: het blijft gewoon hangen. De fout `Free usage limit reached` staat in zijn logboek.
- Start je Kilo via Orchestrator op Windows, dan kan het blijven hangen op `git config --get remote.origin.url`. Rechtstreeks met `kilo run` gebeurde dat niet.
- In Orchestrator wordt een geweigerde opdracht een vraag aan de eigenaar, en dan staat de agent stil. Rechtstreeks weigert het programma zelf en werkt het door.
- Geen teken van leven na 8 minuten: stoppen en de taak aan een ander model geven.
