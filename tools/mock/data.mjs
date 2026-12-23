// Example data for the stand-in for the bot (server.mjs). Everything in here is made up for tests: a student
// «Dilnoza», five small lessons about lighthouses, tree houses and flea markets, a few verbs, two grammar pages.
// None of it comes from the DEUS course, and none of it should: this repository is public.
// Words shown in the app's language are written as [ru, uz, en, de].

const n = (article, noun, plural, tr, ex, links) => ({
  kind: "n", entry: `${article} ${noun}, ${plural === "-" ? "(nur Singular)" : `die ${plural}`}`, head: `${article} ${noun}`,
  article, noun, type: `${article} ${noun}`, tr, ex, ...links,
});
const v = (inf, praet, perf, tr, ex, links) => ({ kind: "v", entry: `${inf}, ${praet}, ${perf}`, head: inf, type: inf, tr, ex, ...links });
const a = (word, tr, ex, links) => ({ kind: "a", entry: word, head: word, type: word, tr, ex, ...links });

/** Five themes of eight words; the lessons of every level take turns with them. */
export const THEMES = [
  {
    id: "leuchtturm", name: "Am Leuchtturm",
    words: [
      n("der", "Leuchtturm", "Leuchttürme", ["маяк", "mayoq", "lighthouse", "ein Turm mit Licht am Meer"], "Der Leuchtturm blinkt die ganze Nacht.", { fam: ["das Leuchtfeuer"] }),
      n("die", "Möwe", "Möwen", ["чайка", "chayka", "seagull", "ein weißer Vogel am Meer"], "Eine Möwe klaut mir das Brötchen."),
      n("das", "Tretboot", "Tretboote", ["водный велосипед", "pedalli qayiq", "pedal boat", "ein Boot, das man mit den Füßen antreibt"], "Unser Tretboot heißt «Pünktchen»."),
      n("die", "Muschel", "Muscheln", ["ракушка", "chig'anoq", "shell", "das Haus von einem kleinen Meerestier"], "In der Muschel rauscht das Meer."),
      v("schnorcheln", "schnorchelte", "ist geschnorchelt", ["плавать с трубкой", "nay bilan suzmoq", "to snorkel", "mit einem Rohr im Mund schwimmen"], "Oma schnorchelt nach ihrem Ring.", { fam: ["der Schnorchel"] }),
      v("winken", "winkte", "hat gewinkt", ["махать рукой", "qo'l silkimoq", "to wave", "mit der Hand hallo sagen"], "Der Kapitän winkt vom Deck."),
      a("windstill", ["безветренный", "shamolsiz", "windless", "ganz ohne Wind"], "Heute ist es windstill.", { ant: ["sturmumtost"] }),
      a("glitschig", ["скользкий", "sirpanchiq", "slippery", "nass und glatt"], "Die Stufen zum Wasser sind glitschig.", { ant: ["knochentrocken"] }),
    ],
  },
  {
    id: "baumhaus", name: "Im Baumhaus",
    words: [
      n("der", "Igel", "Igel", ["ёж", "tipratikan", "hedgehog", "ein kleines Tier mit Stacheln"], "Der Igel schläft unter der Treppe."),
      n("das", "Eichhörnchen", "Eichhörnchen", ["белка", "olmaxon", "squirrel", "ein rotes Tier, das Nüsse sammelt"], "Das Eichhörnchen sucht seine Nüsse."),
      n("die", "Hängematte", "Hängematten", ["гамак", "gamak", "hammock", "ein Bett zwischen zwei Bäumen"], "In der Hängematte liest es sich am besten."),
      n("die", "Strickleiter", "Strickleitern", ["верёвочная лестница", "arqonli narvon", "rope ladder", "eine Leiter aus Seil"], "Zieh die Strickleiter hoch!"),
      v("schaukeln", "schaukelte", "hat geschaukelt", ["качаться", "arg'imchoq uchmoq", "to swing", "hin und her fliegen"], "Wir schaukeln bis in den Abend.", { fam: ["die Schaukel"] }),
      v("knarren", "knarrte", "hat geknarrt", ["скрипеть", "g'ijirlamoq", "to creak", "ein Geräusch wie altes Holz machen"], "Nachts knarren die Bretter.", { syn: ["quietschen"] }),
      a("morsch", ["трухлявый", "chirigan", "rotten", "altes Holz, das gleich bricht"], "Die dritte Stufe ist morsch.", { ant: ["felsenfest"] }),
      a("moosig", ["мшистый", "yo'sin bosgan", "mossy", "voll mit Moos"], "Das Dach ist grün und moosig.", { fam: ["das Moos"] }),
    ],
  },
  {
    id: "troedelmarkt", name: "Auf dem Trödelmarkt",
    words: [
      n("die", "Spieluhr", "Spieluhren", ["музыкальная шкатулка", "musiqali quticha", "music box", "eine Dose, die Musik macht"], "Die Spieluhr kennt nur ein Lied."),
      n("der", "Kerzenständer", "Kerzenständer", ["подсвечник", "shamdon", "candlestick", "da steht die Kerze drin"], "Der Kerzenständer ist aus Messing.", { fam: ["der Kerzenstummel"] }),
      n("das", "Grammofon", "Grammofone", ["граммофон", "grammofon", "gramophone", "so hörte man früher Musik"], "Das Grammofon knistert ein bisschen."),
      n("die", "Murmel", "Murmeln", ["стеклянный шарик", "shisha sharcha", "marble", "eine kleine Kugel zum Spielen"], "Er tauscht drei Murmeln gegen einen Kompass."),
      v("klimpern", "klimperte", "hat geklimpert", ["бренчать", "jiringlamoq", "to jingle", "wie Münzen in der Tasche klingen"], "In Friedas Tasche klimpern ein paar Münzen."),
      v("stöbern", "stöberte", "hat gestöbert", ["рыться в поисках", "titkilab qidirmoq", "to rummage", "ohne Plan suchen und finden"], "Sie stöbert gern in alten Kisten.", { syn: ["kramen"] }),
      a("verrostet", ["ржавый", "zanglagan", "rusty", "mit Rost"], "Der Schlüsselbund ist ganz verrostet.", { ant: ["blitzblank"] }),
      a("kunterbunt", ["пёстрый", "rang-barang", "multicoloured", "mit ganz vielen Farben"], "Ihr Stand ist kunterbunt.", { ant: ["mausgrau"] }),
    ],
  },
  {
    id: "backstube", name: "In der Backstube",
    words: [
      n("der", "Lebkuchen", "Lebkuchen", ["имбирный пряник", "zanjabilli pryanik", "gingerbread", "ein süßes Gebäck im Winter"], "Der Lebkuchen duftet bis auf die Straße."),
      n("das", "Nudelholz", "Nudelhölzer", ["скалка", "o'qlov", "rolling pin", "damit wird der Teig flach"], "Wer hat mein Nudelholz versteckt?"),
      n("die", "Zimtschnecke", "Zimtschnecken", ["булочка с корицей", "dolchinli bulochka", "cinnamon roll", "ein rundes Gebäck mit Zimt"], "Um sechs Uhr sind die Zimtschnecken warm.", { fam: ["die Schnecke"] }),
      n("der", "Puderzucker", "-", ["сахарная пудра", "shakar kukuni", "icing sugar", "Zucker, so fein wie Schnee"], "Auf seiner Nase klebt Puderzucker."),
      v("kneten", "knetete", "hat geknetet", ["месить", "xamir qormoq", "to knead", "den Teig mit den Händen drücken"], "Zehn Minuten kneten, dann ruht der Teig."),
      v("mampfen", "mampfte", "hat gemampft", ["уплетать", "og'iz to'ldirib yemoq", "to munch", "mit vollem Mund essen"], "Wer mampft, der spült auch ab.", { syn: ["futtern"] }),
      a("knusprig", ["хрустящий", "qarsildoq", "crunchy", "außen hart und lecker"], "Die Kruste ist goldbraun und knusprig.", { ant: ["matschig"] }),
      a("mehlig", ["в муке", "unli", "floury", "mit Mehl bestäubt"], "Nach dem Backen ist alles mehlig."),
    ],
  },
  {
    id: "museum", name: "Nachts im Museum",
    words: [
      n("die", "Ritterrüstung", "Ritterrüstungen", ["рыцарские доспехи", "ritsar sovuti", "suit of armour", "Kleidung aus Metall"], "Die Ritterrüstung hat leise geniest.", { fam: ["der Ritter"] }),
      n("der", "Wandteppich", "Wandteppiche", ["гобелен", "devoriy gilam", "tapestry", "ein Teppich, der an der Wand hängt"], "Hinter dem Wandteppich ist eine Tür."),
      n("das", "Mammut", "Mammuts", ["мамонт", "mamont", "mammoth", "ein Elefant mit sehr viel Fell"], "Das Mammut trägt heute eine Mütze."),
      n("die", "Taschenlampe", "Taschenlampen", ["фонарик", "qo'l fonari", "torch", "eine kleine Lampe zum Tragen"], "Die Taschenlampe flackert, dann ist es dunkel."),
      v("tuscheln", "tuschelte", "hat getuschelt", ["шептаться", "shivirlashmoq", "to whisper", "ganz leise miteinander sprechen"], "Im Saal der Mumien tuscheln alle.", { ant: ["krakeelen"] }),
      v("spuken", "spukte", "hat gespukt", ["водиться (о привидениях)", "arvoh kezmoq", "to haunt", "als Geist herumgehen"], "In Raum sieben soll es spuken.", { syn: ["herumgeistern"] }),
      a("verschnörkelt", ["с завитушками", "naqshinkor", "ornate", "mit vielen Kringeln verziert"], "Der Rahmen ist ganz verschnörkelt."),
      a("schummrig", ["полутёмный", "g'ira-shira", "dimly lit", "nicht hell und nicht dunkel"], "Im Keller ist es schummrig.", { ant: ["taghell"] }),
    ],
  },
];

for (const theme of THEMES) for (const word of theme.words) for (const key of ["fam", "syn", "ant"]) word[key] = word[key] || [];

const verb = (part, inf, praet, perf, en, ru) => ({ inf, praet, perf, en, ru, part });
export const VERBS = [
  verb(1, "kegeln", "kegelte", "hat gekegelt", "to go bowling", "играть в кегли"),
  verb(1, "hobeln", "hobelte", "hat gehobelt", "to plane", "строгать"),
  verb(1, "blinzeln", "blinzelte", "hat geblinzelt", "to blink", "моргать"),
  verb(1, "gähnen", "gähnte", "hat gegähnt", "to yawn", "зевать"),
  verb(1, "hopsen", "hopste", "ist gehopst", "to hop", "скакать"),
  verb(1, "jubeln", "jubelte", "hat gejubelt", "to cheer", "ликовать"),
  verb(2, "krakeelen", "krakeelte", "hat krakeelt", "to bawl", "горланить"),
  verb(2, "knabbern", "knabberte", "hat geknabbert", "to nibble", "грызть"),
  verb(2, "murmeln", "murmelte", "hat gemurmelt", "to mumble", "бормотать"),
  verb(2, "niesen", "nieste", "hat geniest", "to sneeze", "чихать"),
  verb(2, "watscheln", "watschelte", "ist gewatschelt", "to waddle", "ковылять вразвалку"),
  verb(2, "schnattern", "schnatterte", "hat geschnattert", "to chatter", "тараторить"),
  verb(3, "rodeln", "rodelte", "ist gerodelt", "to sledge", "кататься на санках"),
  verb(3, "schaukeln", "schaukelte", "hat geschaukelt", "to swing", "качаться"),
  verb(3, "schnarchen", "schnarchte", "hat geschnarcht", "to snore", "храпеть"),
  verb(3, "purzeln", "purzelte", "ist gepurzelt", "to tumble", "кувыркаться"),
  verb(3, "bimmeln", "bimmelte", "hat gebimmelt", "to jingle", "звенеть"),
  verb(3, "hexen", "hexte", "hat gehext", "to cast spells", "колдовать"),
];

/** Two small grammar pages; the topics of all levels take turns with them. */
const GRAMMAR_PAGES = [
  {
    de: "Der, die oder das?",
    title: ["Пример темы: артикли", "Namuna mavzu: artikllar", "Example topic: articles", "Beispielthema: Artikel"],
    rule: ["Это страница-пример для тестов. У каждого слова свой артикль, учи их вместе.", "Bu sinov uchun namuna sahifa. Har bir so'zning o'z artikli bor, birga yodlang.",
      "This is an example page for tests. Every noun has its own article, so learn them together.", "Das ist eine Beispielseite für Tests. Jedes Nomen hat seinen Artikel, lern beide zusammen."],
    table: "der  Leuchtturm   der  Igel\ndie  Möwe         die  Spieluhr\ndas  Tretboot     das  Mammut",
    examples: ["*Der* Igel schläft.", "*Die* Spieluhr spielt.", "*Das* Tretboot wartet."],
    tasks: [
      ["___ Leuchtturm blinkt.", ["Der", "Die", "Das"], 0, "Der Leuchtturm blinkt."],
      ["___ Möwe kreist über uns.", ["Der", "Die", "Das"], 1, "Die Möwe kreist über uns."],
      ["___ Tretboot wartet am Steg.", ["Der", "Die", "Das"], 2, "Das Tretboot wartet am Steg."],
      ["___ Hängematte ist frei.", ["Der", "Die", "Das"], 1, "Die Hängematte ist frei."],
      ["___ Igel macht Pause.", ["Der", "Die", "Das"], 0, "Der Igel macht Pause."],
      ["___ Grammofon knistert.", ["Der", "Die", "Das"], 2, "Das Grammofon knistert."],
    ],
  },
  {
    de: "Hat oder ist?",
    title: ["Пример темы: hat или ist", "Namuna mavzu: hat yoki ist", "Example topic: hat or ist", "Beispielthema: hat oder ist"],
    rule: ["Это страница-пример для тестов. Движение из одного места в другое берёт «ist», остальное чаще «hat».", "Bu sinov uchun namuna sahifa. Bir joydan ikkinchi joyga harakat «ist» oladi, qolganlari ko'pincha «hat».",
      "This is an example page for tests. Moving from one place to another takes «ist», most other verbs take «hat».", "Das ist eine Beispielseite für Tests. Von einem Ort zum anderen: «ist». Sonst meistens: «hat»."],
    table: "ist  gehopst   ist  gerodelt\nhat  gegähnt   hat  geniest",
    examples: ["Der Frosch *ist* in den Teich gehopst.", "Die Ritterrüstung *hat* geniest."],
    tasks: [
      ["Wir ___ den Berg hinuntergerodelt.", ["sind", "haben"], 0, "Wir sind den Berg hinuntergerodelt."],
      ["Opa ___ laut geschnarcht.", ["ist", "hat"], 1, "Opa hat laut geschnarcht."],
      ["Der Clown ___ von der Leiter gepurzelt.", ["ist", "hat"], 0, "Der Clown ist von der Leiter gepurzelt."],
      ["Die Enten ___ laut geschnattert.", ["sind", "haben"], 1, "Die Enten haben laut geschnattert."],
      ["Der Pinguin ___ zum Wasser gewatschelt.", ["ist", "hat"], 0, "Der Pinguin ist zum Wasser gewatschelt."],
      ["Alle ___ gejubelt.", ["sind", "haben"], 1, "Alle haben gejubelt."],
    ],
  },
];

export const GRAMMAR_LEVELS = ["A1", "A2", "B1", "B2", "C1"];
export const GRAMMAR_TOPICS = GRAMMAR_LEVELS.flatMap((level) => [1, 2, 3, 4].map((k) => {
  const page = GRAMMAR_PAGES[(k - 1) % GRAMMAR_PAGES.length];
  return { id: `demo_${level.toLowerCase()}_${k}`, level, page, title: page.title.map((text) => `${text} ${k}`), title_de: `${page.de} (${level}, ${k})` };
}));

export const PREPOSITION_ITEMS = [
  ["Die Möwe sitzt ___ dem Leuchtturm.", ["auf", "zwischen", "gegen"], 0, "Die Möwe sitzt auf dem Leuchtturm."],
  ["Der Igel schläft ___ der Treppe.", ["unter", "aus", "seit"], 0, "Der Igel schläft unter der Treppe."],
  ["Hinter ___ Wandteppich ist eine Tür.", ["dem", "den", "der"], 0, "Hinter dem Wandteppich ist eine Tür."],
  ["Sie stöbert ___ alten Kisten.", ["in", "bis", "ohne"], 0, "Sie stöbert in alten Kisten."],
  ["Oma schnorchelt ___ ihrem Ring.", ["nach", "um", "für"], 0, "Oma schnorchelt nach ihrem Ring."],
  ["Die Hängematte hängt ___ zwei Bäumen.", ["zwischen", "gegen", "bis"], 0, "Die Hängematte hängt zwischen zwei Bäumen."],
];

/** The other learners in this week's list: animals, so nobody mistakes them for real people. */
export const LEARNERS = [["Fuchs", 120, 1], ["Eule", 90, 0], ["Biber", 40, 0], ["Dachs", 20, 0]];

export const PHRASES = {
  levels: ["a2", "b1"].map((id) => ({
    id,
    exams: [{
      id: "demo", name: "Beispielprüfung: nur zum Testen",
      sprechen: [
        { title: "Teil 1 · Sich begrüßen", note: "Erfundene Beispielsätze.", blocks: [{ title: "Leinen los!", items: ["Ahoi, ich bin die Neue aus dem Leuchtturm.", "Darf ich mich zu dir in die Hängematte setzen?", "Der Igel und ich kommen aus demselben Dorf."] }] },
        { title: "Teil 2 · Etwas zeigen", note: "Erfundene Beispielsätze.", blocks: [{ title: "Überleitung", items: ["Jetzt drehe ich die Spieluhr auf und erzähle weiter.", "Auf dem nächsten Bild seht ihr unser Baumhaus."] }] },
      ],
      schreiben: [{ title: "Teil 1 · Eine Nachricht", note: "Erfundene Beispielsätze.", blocks: [{ title: "Ahoi und tschüss", items: ["Viele Grüße aus der Backstube!", "Bring bitte Puderzucker mit."] }] }],
    }],
  })),
};

export const CLUB_IDEAS = [["i1", "Leuchttürme", 5], ["i2", "Omas Rezepte", 3], ["i3", "Geister im Museum", 2]];

/** DEUS Sprechen: topics to talk about and one made-up feedback. */
export const TALK_TOPICS = [
  ["Mein Baumhaus", ["Wo steht es?", "Wer darf hinein?", "Was machst du dort, wenn es regnet?"]],
  ["Ein Tag im Leuchtturm", ["Wer wohnt dort?", "Was sieht man von oben?", "Würdest du dort wohnen wollen?"]],
  ["Der beste Fund vom Trödelmarkt", ["Was hast du gefunden?", "Wie viel hat es gekostet?", "Wo steht es jetzt?"]],
  ["Eine Nacht im Museum", ["Welches Museum?", "Wen nimmst du mit?", "Was hörst du um Mitternacht?"]],
];
export const TALK_FEEDBACK = "Schön erzählt, Dilnoza! Man sieht das Baumhaus richtig vor sich.\nLänge: genau richtig.\n"
  + "Ein Fehler zum Üben:\n- wir haben gehopst → wir sind gehopst (von einem Ort zum anderen: mit sein)\nDein Fokus: noch ein Beispiel mehr.";
