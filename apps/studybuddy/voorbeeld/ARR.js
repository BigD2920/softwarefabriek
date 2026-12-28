[
 {
  "n": 1,
  "t": "Een rij maken",
  "o": "csharp-06-01",
  "b": [
   "`new int[4]` maakt een rij met 4 plaatsen. Elke plaats begint op `0`."
  ],
  "code": "int[] cups = new int[4];\nConsole.WriteLine(cups.Length);",
  "joke": "Vier lege koppen, nu nog koffie.",
  "x": {
   "titel": "Stap 1 · EmptyRow",
   "methode": "EmptyRow",
   "samenvatting": "Maak een int-array met 6 plaatsen en toon de lengte.",
   "voorbeeld": "Plaatsen: 6"
  }
 },
 {
  "n": 2,
  "t": "Lezen en schrijven",
  "o": "csharp-06-02",
  "b": [
   "`cups[0]` is de eerste plaats."
  ],
  "code": "cups[0] = 3;\nConsole.WriteLine(cups[0]);",
  "joke": "De eerste is nul. Ook op het podium.",
  "x": {
   "titel": "Stap 2 · FirstAndLast",
   "methode": "FirstAndLast",
   "samenvatting": "Zet drie steden in een array. Toon de eerste en de laatste.",
   "voorbeeld": "Eerste: Gent\nLaatste: Brugge"
  }
 },
 {
  "n": 3,
  "t": "Meteen invullen",
  "o": "csharp-06-01",
  "b": [
   "Met accolades vul je de rij direct in."
  ],
  "code": "string[] pets = { \"kat\", \"vis\" };",
  "joke": "De vis zegt niets, maar telt wel mee.",
  "x": {
   "titel": "Stap 3 · PetList",
   "methode": "PetList",
   "samenvatting": "Vul een array met 3 dieren en toon ze alle drie.",
   "voorbeeld": "kat\nvis\nhamster"
  }
 },
 {
  "n": 4,
  "t": "Overlopen met for",
  "o": "csharp-06-02",
  "b": [
   "Loop van `0` tot net voor `Length`."
  ],
  "code": "for (int i = 0; i < pets.Length; i++)\n{\n    Console.WriteLine(pets[i]);\n}",
  "joke": "De lus loopt rondjes, jij hoeft niet te lopen.",
  "x": {
   "titel": "Stap 4 · NumberedList",
   "methode": "NumberedList",
   "samenvatting": "Toon een array van 4 kleuren met een nummer ervoor.",
   "voorbeeld": "1. rood\n2. blauw\n3. geel\n4. groen"
  }
 },
 {
  "n": 5,
  "t": "Optellen",
  "o": "csharp-06-02",
  "b": [
   "Hou de som bij in een variabele buiten de lus."
  ],
  "code": "int sum = 0;\nfor (int i = 0; i < cups.Length; i++)\n{\n    sum += cups[i];\n}",
  "joke": "Elke kop telt.",
  "x": {
   "titel": "Stap 5 · TotalPoints",
   "methode": "TotalPoints",
   "samenvatting": "Tel 5 scores in een array op en toon het totaal.",
   "voorbeeld": "Totaal: 34"
  }
 },
 {
  "n": 6,
  "t": "De grootste zoeken",
  "o": "csharp-06-02",
  "b": [
   "Begin met de eerste waarde en vergelijk met de rest."
  ],
  "code": "int max = cups[0];\nfor (int i = 1; i < cups.Length; i++)\n{\n    if (cups[i] > max)\n    {\n        max = cups[i];\n    }\n}",
  "joke": "Wie het grootst is, mag vooraan.",
  "x": {
   "titel": "Stap 6 · Tallest",
   "methode": "Tallest",
   "samenvatting": "Zoek de grootste lengte in een array van 5 lengtes.",
   "voorbeeld": "Grootste: 192"
  }
 },
 {
  "n": 7,
  "t": "Random",
  "o": "csharp-06-01",
  "b": [
   "`random.Next(1, 7)` geeft 1 tot en met 6."
  ],
  "code": "Random random = new Random();\nint roll = random.Next(1, 7);",
  "joke": "De dobbelsteen luistert naar niemand.",
  "x": {
   "titel": "Stap 7 · RollDice",
   "methode": "RollDice",
   "samenvatting": "Vul een array met 5 worpen en toon ze op één regel.",
   "voorbeeld": "3 6 1 4 4"
  }
 },
 {
  "n": 8,
  "t": "List",
  "o": "csharp-06-01",
  "b": [
   "Een `List` kan wel groeien met `Add`. Het aantal is `Count`."
  ],
  "code": "List<string> bag = new List<string>();\nbag.Add(\"appel\");\nConsole.WriteLine(bag.Count);",
  "joke": "Een rugzak met elastiek.",
  "x": {
   "titel": "Stap 8 · PackingList",
   "methode": "PackingList",
   "samenvatting": "Voeg 3 dingen toe aan een List en toon het aantal.",
   "voorbeeld": "In de tas: 3"
  }
 }
]
