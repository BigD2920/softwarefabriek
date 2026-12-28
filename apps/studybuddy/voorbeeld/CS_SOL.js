{
 "H1-Greeting": {
  "klasse": "Examples",
  "nieuw": true,
  "code": "public static void Greeting()\n{\n    Console.Write(\"Hoe heet je? \");\n    string name = Console.ReadLine();\n    Console.WriteLine($\"Dag {name}, welkom!\");\n}",
  "methods": [
   "Greeting"
  ],
  "bron": "Voorbeeldinhoud"
 },
 "H6-Shelves": {
  "klasse": "Examples",
  "nieuw": false,
  "code": "public static void Shelves()\n{\n    string[] plants = { \"varen\", \"cactus\", \"klimop\", \"munt\" };\n    for (int i = 0; i < plants.Length; i++)\n    {\n        Console.WriteLine($\"{i + 1}. {plants[i]}\");\n    }\n}",
  "methods": [
   "Shelves"
  ],
  "bron": "Voorbeeldinhoud"
 }
}
