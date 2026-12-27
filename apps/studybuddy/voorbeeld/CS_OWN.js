{
 "H6": {
  "h": "H6",
  "titel": "Arrays, Random en List",
  "sub": "Veel waarden in één variabele",
  "src": "https://learn.microsoft.com/nl-nl/dotnet/csharp/",
  "vak": "csharp",
  "slides": [
   {
    "t": "Een rij waarden",
    "o": "csharp-06-01",
    "b": [
     "Een **array** houdt waarden van één type bij.",
     "De lengte kies je bij het aanmaken en ligt daarna vast."
    ],
    "code": "int[] steps = new int[7];\nstring[] plants = { \"varen\", \"cactus\" };",
    "lang": "cs"
   },
   {
    "t": "De index",
    "o": "csharp-06-02",
    "b": [
     "Tellen begint bij `0`.",
     "De laatste plaats is `Length - 1`."
    ],
    "code": "Console.WriteLine(plants[0]);\nConsole.WriteLine(plants[plants.Length - 1]);",
    "lang": "cs",
    "box": [
     "waarschuwing",
     "Een index die niet bestaat, stopt je programma met een fout."
    ]
   }
  ]
 }
}
