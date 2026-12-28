// Texts used on several pages. One entry per text, all four languages side by side.
// {name} placeholders are filled in by app.js.
window.T = window.T || {};
Object.assign(window.T, {
  // navigation
  "nav.kurse": { en: "Courses", ru: "Курсы", uz: "Kurslar", de: "Kurse" },
  "nav.stk": { en: "Studienkolleg", ru: "Studienkolleg", uz: "Studienkolleg", de: "Studienkolleg" },
  "nav.ausbildung": { en: "Ausbildung", ru: "Ausbildung", uz: "Ausbildung", de: "Ausbildung" },
  "nav.visum": { en: "Visa", ru: "Виза", uz: "Viza", de: "Visum" },
  "nav.results": { en: "Results", ru: "Результаты", uz: "Natijalar", de: "Ergebnisse" },
  "nav.lernen": { en: "DEUS Lernen", ru: "DEUS Lernen", uz: "DEUS Lernen", de: "DEUS Lernen" },
  "lernen.open": { en: "Open DEUS Lernen", ru: "Открыть DEUS Lernen", uz: "DEUS Lernen'ni ochish", de: "DEUS Lernen öffnen" },
  "nav.sophie": { en: "Sophie AI", ru: "Sophie AI", uz: "Sophie AI", de: "Sophie KI" },
  "nav.international": { en: "International", ru: "Иностранцам", uz: "Xorijliklar uchun", de: "International" },
  "nav.club": { en: "Speaking club", ru: "Разговорный клуб", uz: "Suhbat klubi", de: "Sprachclub" },
  "nav.germany": { en: "Germany", ru: "Германия", uz: "Germaniya", de: "Deutschland" },
  "nav.more": { en: "More", ru: "Ещё", uz: "Yana", de: "Mehr" },

  "cta.book": { en: "Book a class", ru: "Записаться на урок", uz: "Darsga yozilish", de: "Stunde buchen" },
  "cta.courses": { en: "See the courses", ru: "Смотреть курсы", uz: "Kurslarni ko'rish", de: "Kurse ansehen" },
  "cta.more": { en: "Learn more", ru: "Подробнее", uz: "Batafsil", de: "Mehr erfahren" },
  "cta.allResults": { en: "All results", ru: "Все результаты", uz: "Barcha natijalar", de: "Alle Ergebnisse" },

  "cur.som": { en: "UZS", ru: "сум", uz: "so'm", de: "UZS" },
  "lang.de": { en: "German", ru: "немецкого", uz: "Nemis", de: "Deutschen" },
  "lang.ru": { en: "Russian", ru: "русского", uz: "Rus", de: "Russischen" },

  "stat.teach": { en: "years of teaching", ru: "лет преподавания", uz: "yillik o'qituvchilik tajribasi", de: "Jahre Unterrichts\u00ADerfahrung" },
  "stat.de": { en: "years of experience in Germany", ru: "лет опыта в Германии", uz: "yil Germaniyadagi tajriba", de: "Jahre Erfahrung in Deutschland" },
  "stat.world": { en: "students from all over the world", ru: "студенты со всего мира", uz: "butun dunyodan talabalar", de: "Lernende aus der ganzen Welt" },

  "country.uz": { en: "Uzbekistan", ru: "Узбекистан", uz: "O'zbekiston", de: "Usbekistan" },
  "country.ua": { en: "Ukraine", ru: "Украина", uz: "Ukraina", de: "Ukraine" },
  "country.kz": { en: "Kazakhstan", ru: "Казахстан", uz: "Qozog'iston", de: "Kasachstan" },
  "country.tr": { en: "Türkiye", ru: "Турция", uz: "Turkiya", de: "Türkei" },
  "country.ps": { en: "Palestine", ru: "Палестина", uz: "Falastin", de: "Palästina" },
  "country.ru": { en: "Russia", ru: "Россия", uz: "Rossiya", de: "Russland" },
  "country.ng": { en: "Nigeria", ru: "Нигерия", uz: "Nigeriya", de: "Nigeria" },
  "country.lb": { en: "Lebanon", ru: "Ливан", uz: "Livan", de: "Libanon" },

  // the three course formats
  "course.klasse.name": { en: "Klasse", ru: "Klasse", uz: "Klasse", de: "Klasse" },
  "course.klasse.kind": { en: "Group class", ru: "Группа", uz: "Guruh", de: "Gruppenkurs" },
  "course.klasse.sub": { en: "Learn with a full class", ru: "Учись в полноценной группе", uz: "To'liq guruhda o'qing", de: "Lernen in der ganzen Klasse" },
  "course.klasse.text": {
    en: "A steady pace and plenty of partners to speak with. The best value if you want structure and regular practice.",
    ru: "Ровный темп и много собеседников для практики. Самый выгодный вариант, если нужны система и регулярность.",
    uz: "Barqaror sur'at va mashq uchun ko'plab suhbatdoshlar. Tizim va muntazamlik kerak bo'lsa, eng qulay variant.",
    de: "Ein gleichmäßiges Tempo und viele Gesprächspartner. Das beste Preis-Leistungs-Verhältnis, wenn du Struktur und regelmäßige Übung willst.",
  },
  "course.privatgruppe.name": { en: "Privatgruppe", ru: "Privatgruppe", uz: "Privatgruppe", de: "Privatgruppe" },
  "course.privatgruppe.kind": { en: "Private group", ru: "Мини-группа", uz: "Mini-guruh", de: "Kleingruppe" },
  "course.privatgruppe.sub": { en: "Your own group of 3–6 people", ru: "Своя группа из 3–6 человек", uz: "3–6 kishilik o'z guruhingiz", de: "Eine eigene Gruppe mit 3–6 Personen" },
  "course.privatgruppe.text": {
    en: "Small enough for the teacher to hear everyone in every lesson, big enough to practise real conversations.",
    ru: "Достаточно мало, чтобы преподаватель слышал каждого на каждом уроке, и достаточно много для живых диалогов.",
    uz: "O'qituvchi har darsda har bir talabani eshitishi uchun yetarlicha kichik, jonli suhbatlar uchun esa yetarlicha katta.",
    de: "Klein genug, damit die Lehrkraft in jeder Stunde alle hört, groß genug für echte Gespräche.",
  },
  "course.privat.name": { en: "Privat", ru: "Privat", uz: "Privat", de: "Privat" },
  "course.privat.kind": { en: "One-to-one", ru: "Индивидуально", uz: "Individual", de: "Einzelunterricht" },
  "course.privat.sub": { en: "Just you and your teacher", ru: "Только ты и преподаватель", uz: "Faqat siz va o'qituvchi", de: "Nur du und deine Lehrkraft" },
  "course.privat.text": {
    en: "Every minute is built around your goal: an exam date, the Studienkolleg, a job interview. The fastest way forward.",
    ru: "Каждая минута подстроена под твою цель: дату экзамена, Studienkolleg, собеседование. Самый быстрый путь.",
    uz: "Har bir daqiqa maqsadingizga moslashtiriladi: imtihon sanasi, Studienkolleg, ish suhbati. Eng tez yo'l.",
    de: "Jede Minute dreht sich um dein Ziel: Prüfungstermin, Studienkolleg, Vorstellungsgespräch. Der schnellste Weg.",
  },
  "course.perMonth": { en: "per month", ru: "в месяц", uz: "oyiga", de: "pro Monat" },
  "course.perPersonMonth": { en: "per person / month", ru: "с человека в месяц", uz: "bir kishi uchun oyiga", de: "pro Person / Monat" },
  "course.size": { en: "{lo}–{hi} students", ru: "{lo}–{hi} человек в группе", uz: "Guruhda {lo}–{hi} kishi", de: "{lo}–{hi} Teilnehmende" },
  "course.one": { en: "1 student", ru: "1 ученик", uz: "1 talaba", de: "1 Person" },
  "course.schedule": { en: "{n}× a week, {m} min", ru: "{n} раза в неделю по {m} мин", uz: "Haftasiga {n} marta, {m} daqiqadan", de: "{n}× pro Woche, je {m} Min." },
  "course.lessons": { en: "{n} lessons a month", ru: "{n} уроков в месяц", uz: "Oyiga {n} ta dars", de: "{n} Stunden im Monat" },
  "course.more": { en: "Learn more", ru: "Подробнее", uz: "Batafsil", de: "Mehr erfahren" },
  "course.book": { en: "Book a class", ru: "Записаться", uz: "Yozilish", de: "Buchen" },
  "course.fixedNote": {
    en: "Prices are fixed in so'm. We review them once every 6 months.",
    ru: "Цены зафиксированы в сумах. Мы пересматриваем их раз в 6 месяцев.",
    uz: "Narxlar so'mda belgilangan. Ularni 6 oyda bir marta qayta ko'rib chiqamiz.",
    de: "Die Preise sind in So'm festgelegt. Wir prüfen sie alle 6 Monate.",
  },
  "course.rateNote": {
    en: "* The so'm amount follows the euro rate: the average Central Bank of Uzbekistan rate of the last 6 months (≈ {rate} so'm per euro), rounded up to 10 000. The price in euro stays the same.",
    ru: "* Сумма в сумах зависит от курса евро: средний курс ЦБ Узбекистана за последние 6 месяцев (≈ {rate} сум за евро), округлено вверх до 10 000. Цена в евро не меняется.",
    uz: "* So'mdagi summa yevro kursiga bog'liq: O'zbekiston Markaziy bankining so'nggi 6 oylik o'rtacha kursi (1 yevro ≈ {rate} so'm), 10 000 gacha yuqoriga yaxlitlangan. Yevrodagi narx o'zgarmaydi.",
    de: "* Der So'm-Betrag richtet sich nach dem Eurokurs: Durchschnittskurs der Zentralbank Usbekistans der letzten 6 Monate (≈ {rate} So'm pro Euro), auf 10 000 aufgerundet. Der Preis in Euro bleibt gleich.",
  },

  // results and reviews
  "you.title": { en: "Your certificate", ru: "Твой сертификат", uz: "Sizning sertifikatingiz", de: "Dein Zertifikat" },
  "you.who": { en: "Your name · coming soon", ru: "Твоё имя · скоро", uz: "Sizning ismingiz · tez orada", de: "Dein Name · bald" },
  "you.text": {
    en: "The next certificate is yours. It all starts with your decision to learn German seriously.",
    ru: "Следующий сертификат — твой. Всё начинается с твоего решения учить немецкий всерьёз.",
    uz: "Keyingi sertifikat — sizniki. Hammasi nemis tilini jiddiy o'rganish qaroringizdan boshlanadi.",
    de: "Das nächste Zertifikat ist deins. Alles beginnt mit deiner Entscheidung, ernsthaft Deutsch zu lernen.",
  },
  "results.next": { en: "+ {exam}: {level} after {n} months", ru: "+ {exam}: {level} через {n} мес.", uz: "+ {exam}: {n} oydan so'ng {level}", de: "+ {exam}: {level} nach {n} Monaten" },
  "results.months": { en: "Preparation: {n} months", ru: "Подготовка: {n} мес.", uz: "Tayyorgarlik: {n} oy", de: "Vorbereitung: {n} Monate" },
  "results.via": { en: "{level} after {n} months", ru: "{level} через {n} мес.", uz: "{n} oydan so'ng {level}", de: "{level} nach {n} Monaten" },
  "results.fromTo": { en: "From {from} to {level}: {n} months", ru: "С {from} до {level}: {n} мес.", uz: "{from} dan {level} gacha: {n} oy", de: "Von {from} bis {level}: {n} Monate" },
  "reviews.title": { en: "What students say", ru: "Что говорят студенты", uz: "Talabalar fikri", de: "Das sagen unsere Lernenden" },
  "reviews.meta": { en: "{level} in {n} months", ru: "{level} за {n} мес.", uz: "{n} oyda {level}", de: "{level} in {n} Monaten" },
  "reviews.monthsOnly": { en: "{n} months at DEUS", ru: "{n} мес. в DEUS", uz: "DEUS'da {n} oy", de: "{n} Monate bei DEUS" },
  "reviews.more": { en: "Read more", ru: "Читать полностью", uz: "To'liq o'qish", de: "Weiterlesen" },
  "reviews.less": { en: "Show less", ru: "Свернуть", uz: "Yig'ish", de: "Weniger anzeigen" },
  "reviews.translated": { en: "Translated from {from}", ru: "Перевод с {from}", uz: "{from} tilidan tarjima", de: "Übersetzt aus dem {from}" },

  // Telegram block
  "tg.title": { en: "Find us on Telegram", ru: "Мы в Telegram", uz: "Biz Telegramda", de: "Wir auf Telegram" },
  "tg.channel.title": { en: "DEUS channel", ru: "Канал DEUS", uz: "DEUS kanali", de: "DEUS-Kanal" },
  "tg.channel.text": { en: "Materials, exam tips, speaking clubs and new student results.", ru: "Материалы, советы к экзаменам, разговорные клубы и новые результаты студентов.", uz: "Materiallar, imtihon maslahatlari, suhbat klublari va talabalarning yangi natijalari.", de: "Materialien, Prüfungstipps, Sprachclubs und neue Ergebnisse unserer Lernenden." },
  "tg.channel.btn": { en: "Subscribe", ru: "Подписаться", uz: "Obuna bo'lish", de: "Abonnieren" },
  "tg.bot.title": { en: "Sophie — your AI teacher", ru: "Sophie — твой AI-преподаватель", uz: "Sophie — sizning AI-o'qituvchingiz", de: "Sophie — deine KI-Lehrerin" },
  "tg.bot.text": { en: "A level check, flashcards, practice chat and homework help — any time.", ru: "Тест уровня, карточки, практика и помощь с домашкой — в любое время.", uz: "Daraja testi, kartochkalar, mashq va uy vazifasiga yordam — istalgan vaqtda.", de: "Einstufungstest, Karteikarten, Übungschat und Hausaufgabenhilfe — jederzeit." },
  "tg.bot.btn": { en: "Open Sophie", ru: "Открыть Sophie", uz: "Sophie'ni ochish", de: "Sophie öffnen" },

  // the end of a page: one booking button, and under it the only place that says the first lesson is free
  "final.title": { en: "45 minutes, and you have a plan.", ru: "45 минут — и\u00a0у\u00a0тебя есть план.", uz: "45\u00a0daqiqa\u00a0— va\u00a0rejangiz tayyor.", de: "45 Minuten, und du hast einen Plan." },
  "final.text": { en: "In your first class the teacher finds your level and maps the way to your exam.", ru: "На первом уроке преподаватель определит твой уровень и составит план до нужного экзамена.", uz: "Birinchi darsda o'qituvchi darajangizni aniqlaydi va kerakli imtihongacha reja tuzadi.", de: "In der ersten Stunde bestimmt die Lehrkraft dein Niveau und macht einen Plan bis zu deiner Prüfung." },
  "final.free": { en: "The first class is free.", ru: "Первый урок бесплатный.", uz: "Birinchi dars bepul.", de: "Die erste Stunde ist kostenlos." },

  // footer
  "foot.tag": { en: "German from A1 to C1 — and everything that comes after: exams, documents, visa, arrival.", ru: "Немецкий от A1 до C1 — и всё, что дальше: экзамены, документы, виза, переезд.", uz: "A1 dan C1 gacha nemis tili — va undan keyingi hamma narsa: imtihonlar, hujjatlar, viza, ko'chib o'tish.", de: "Deutsch von A1 bis C1 — und alles, was danach kommt: Prüfungen, Unterlagen, Visum, Ankunft." },
  "foot.channel": { en: "Telegram channel", ru: "Telegram-канал", uz: "Telegram kanal", de: "Telegram-Kanal" },
  "footer.teacher": { en: "Message the teacher", ru: "Написать преподавателю", uz: "O'qituvchiga yozish", de: "Lehrkraft anschreiben" },
});
