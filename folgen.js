// KAZEN – Folgen und Figuren. Hier pflegen, index.html muss nicht angefasst werden.
// Neue Folge: Drive-Link (Freigabe "Jeder mit dem Link") in "link" eintragen und status auf "online" setzen.
// Alternativ: Video als HLS im Repo (folgen/NN/playlist.m3u8) in "hls" eintragen.
// status: "online" = Folge ansehen, "trailer" = nur Trailer, "bald" = in Arbeit
window.KAZEN = {
  folgen: [
    {
      nr: 1, titel: "Der Junge mit dem Steinherz", dauer: "9:41", status: "online", termin: "",
      bild: "bilder/folge1.jpg", farbe: "#c8402c",
      text: "Auf der Insel Hōrai fängt Kai mit bloßen Händen einen Königsthunfisch, und Onkel Gen warnt vor dem Glutmond. In der Nacht färbt sich der Mond rot, ein Koloss steigt aus dem Meer, und Mira liegt unter den Trümmern. Kai entfesselt sein Kaze und besiegt den Riesen. Der Preis: Sein rechter Arm wird zu Stein.",
      link: "https://drive.google.com/file/d/1sl0Gpni6mzwowB2F4MZ_ODUpPoSzEIe0/view",
      trailer: ""
    },
    {
      nr: 2, titel: "Der letzte Kagemori", dauer: "9:55", status: "online", termin: "",
      hls: "folgen/02/playlist.m3u8", poster: "bilder/folge2_vorschau.jpg",
      bild: "bilder/folge2.jpg", farbe: "#3b4a7a",
      text: "Aus dem Sturm kommt ein Jäger: Ryu, der letzte Überlebende des Kagemori-Clans. Er hat den Koloss bis an Hōrais Küste verfolgt und findet dort einen Jungen mit einem Herz aus Stein. Für Ryu ist Kai nur eines: eine Gefahr.",
      link: "",
      trailer: "https://drive.google.com/file/d/1Jfvd1KiZ9IloNAziLLA534qxjcexCnzW/view"
    },
    {
      nr: 3, titel: "Ein Schiff aus Schrott", dauer: "ca. 15 Min.", status: "bald", termin: "Bald",
      bild: "bilder/folge3.jpg", farbe: "#d08a3a",
      text: "Solange Kai auf Hōrai bleibt, kommen die Kolosse. Also baut er mit Mira und Gen aus einem alten Wrack ein Schiff, und nachts kriechen die Splitterkrabben aus dem leuchtenden Meer. Am Ende läuft der Windfänger aus, mit einer Welle unter dem Mond auf dem Segel.",
      link: "", trailer: ""
    },
    {
      nr: 4, titel: "Die Pfanne des Kochs", dauer: "ca. 15 Min.", status: "bald", termin: "Bald",
      bild: "bilder/folge4.jpg", farbe: "#8a5a32",
      text: "Kai hat den ganzen Proviant gegessen. Auf der Marktinsel Kanehama treffen sie Taro, einen riesigen, ängstlichen Koch, der Schutzgeld an Kapitän Haiko zahlt. Dann sieht Haiko Kais Steinhand und stiehlt den Windfänger mitsamt Mira.",
      link: "", trailer: ""
    }
  ],
  // Nur Titel, damit nichts verraten wird
  geplant: [[5,"Die Mauerstadt"],[6,"Prüfung der Fünf Elemente"],[7,"Sturm gegen Schatten"],[8,"Vespers Angebot"],[9,"Der Fall der Mauer"],[10,"Orkan"],[11,"Was unter dem Meer schläft"],[12,"Erben des Sturms"]],
  figuren: [
    { id: "kai", name: "Kai Arashi", rolle: "Held · 16", farbe: "#c8402c", text: "Wurde als Baby am Strand von Hōrai gefunden. In seiner Brust schlägt ein Kolossherz. Laut, mutig, isst zu viel und will zum Ende des Meeres, um zu erfahren, woher er kommt." },
    { id: "mira", name: "Mira Sol", rolle: "Navigatorin und Erfinderin · 15", farbe: "#d08a3a", text: "Erfinderin mit Fliegerbrille und der klügste Kopf der Crew. Sie kann kein Kaze, aber sie hat Kai ein Schiff versprochen, das beste im ganzen Splittermeer." },
    { id: "gen", name: "Onkel Gen", rolle: "Mentor · 60", farbe: "#b49a3c", text: "Meditiert am liebsten mit Sake. Seine Hand hat er nicht verloren, sagt er, sondern bezahlt. Er weiß mehr über die Kolosse, als er zugibt." },
    { id: "ryu", name: "Ryu Kagemori", rolle: "Rivale · 17", farbe: "#3b4a7a", text: "Der letzte Kagemori. Seit sein Clan in einer einzigen Nacht unterging, jagt er Kolosse, und vielleicht bald auch Kai." },
    { id: "taro", name: "Taro „Bauch“ Iwa", rolle: "Koch · 19", farbe: "#8a5a32", text: "Ein riesiger Koch mit einer Eisenpfanne, die einen Anker aufhält. Stark wie ein Bär und ängstlich wie ein Hase. Ab Folge 4 dabei." },
    { id: "vesper", name: "Vesper", rolle: "Gegenspielerin", farbe: "#9e1b1b", text: "Anführerin des Ordens der Steinkrone. Leise, elegant und unheimlich ruhig. Was sie mit den Kolossen vorhat, weiß noch niemand." }
  ]
};
