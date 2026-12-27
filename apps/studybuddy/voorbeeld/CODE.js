{
 "wt12": {
  "title": "JavaScript: script koppelen",
  "course": "https://developer.mozilla.org/nl/docs/Web/JavaScript",
  "starter": "<!DOCTYPE html>\n<html lang=\"nl\">\n<head>\n    <meta charset=\"UTF-8\">\n    <title>Voorbeeld</title>\n</head>\n<body>\n    <h1>Dag</h1>\n</body>\n</html>\n",
  "dur": 15,
  "src": "geluid/stilte.wav",
  "steps": [
   {
    "ch": "Koppelen",
    "newCh": true,
    "title": "Een script in de head",
    "file": "index.html",
    "lang": "html",
    "code": "<!DOCTYPE html>\n<html lang=\"nl\">\n<head>\n    <meta charset=\"UTF-8\">\n    <title>Voorbeeld</title>\n    <script type=\"module\" src=\"js/script.js\"></script>\n</head>\n<body>\n    <h1>Dag</h1>\n</body>\n</html>\n",
    "ex": [
     "`src` is het pad naar je script."
    ],
    "tr": "type",
    "tf": 1,
    "tt": 3,
    "pv": null,
    "t0": 0,
    "t1": 7,
    "cues": [
     [
      "K",
      0.5,
      7,
      "Zet het script in de head."
     ]
    ]
   },
   {
    "ch": "Koppelen",
    "newCh": false,
    "title": "Iets in de console",
    "file": "js/script.js",
    "lang": "js",
    "code": "console.log(\"Dag\");\n",
    "ex": [
     "`console.log` schrijft naar de console."
    ],
    "tr": "fade",
    "tf": 1,
    "tt": null,
    "pv": "console",
    "t0": 7,
    "t1": 15,
    "cues": [
     [
      "L",
      7,
      14,
      "Kijk nu in de console."
     ]
    ]
   }
  ]
 }
}
