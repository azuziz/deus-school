window.T = window.T || {};
// FAQ on the Courses page. The order is in app.js (FAQ). A question can have a ".uz" answer for visitors
// from Uzbekistan; {klasse}, {privatgruppe}, {privat} become the course prices. "\n" starts a new paragraph.
Object.assign(window.T, {
  "faq.title": { en: "Questions and answers", ru: "Вопросы и ответы", uz: "Savollar va javoblar", de: "Fragen und Antworten" },

  "faq.lessons.q": { en: "How do the lessons work?", ru: "Как проходят уроки?", uz: "Darslar qanday o'tadi?", de: "Wie läuft der Unterricht ab?" },
  "faq.lessons.a": {
    en: "All lessons are live and online with your teacher, 3 times a week, 12 lessons a month. Between lessons you practise in our app DEUS Lernen and with Sophie, our AI teacher in Telegram, any time of day.",
    ru: "Все уроки проходят вживую онлайн с преподавателем, 3 раза в неделю, 12 уроков в месяц. Между уроками ты занимаешься в нашем приложении DEUS Lernen и с Sophie, нашим ИИ-преподавателем в Telegram, в любое время суток.",
    uz: "Barcha darslar o'qituvchi bilan jonli onlayn o'tadi: haftasiga 3 marta, oyiga 12 ta dars. Darslar orasida DEUS Lernen ilovamizda va Telegramdagi sun'iy intellekt o'qituvchimiz Sophie bilan istalgan vaqtda mashq qilasiz.",
    de: "Alle Stunden finden live und online mit deiner Lehrkraft statt, 3-mal pro Woche, 12 Stunden im Monat. Zwischen den Stunden übst du in unserer App DEUS Lernen und mit Sophie, unserer KI-Lehrerin in Telegram, zu jeder Tageszeit.",
  },

  "faq.books.q": { en: "Do I need to buy books?", ru: "Нужно ли покупать учебники?", uz: "Kitob sotib olishim kerakmi?", de: "Muss ich Bücher kaufen?" },
  "faq.books.a": {
    en: "No. E-books and audio for your course are free. For every level we choose the best books, and you get them when you start.\nStudents also get our app DEUS Lernen for free, with tasks and vocabulary made for our course.",
    ru: "Нет. Электронные учебники и аудио для курса бесплатны. Для каждого уровня мы выбираем лучшие книги, и ты получаешь их в начале курса.\nКроме того, студенты бесплатно получают наше приложение DEUS Lernen с заданиями и лексикой, подобранными под наш курс.",
    uz: "Yo'q. Kurs uchun elektron kitoblar va audio bepul. Har bir daraja uchun eng yaxshi kitoblarni tanlaymiz va ularni o'qish boshida olasiz.\nShuningdek, o'quvchilar DEUS Lernen ilovamizdan bepul foydalanadi: undagi topshiriqlar va so'zlar aynan bizning kursimizga moslangan.",
    de: "Nein. E-Books und Audios für deinen Kurs sind kostenlos. Für jedes Niveau wählen wir die besten Bücher aus, und du bekommst sie zum Start.\nAußerdem bekommen unsere Lernenden die App DEUS Lernen kostenlos, mit Aufgaben und Wortschatz passend zu unserem Kurs.",
  },

  "faq.method.q": { en: "How do you teach?", ru: "Как вы преподаёте?", uz: "Qanday o'qitasiz?", de: "Wie unterrichtet ihr?" },
  "faq.method.a": {
    en: "We train all four skills: speaking, writing, listening and reading. All problems and difficult tasks are discussed and explained in class. For exams we do mock tests in the real exam format (Goethe, telc, ÖSD, TestDaF, DTZ), with detailed feedback on writing and speaking.",
    ru: "Мы тренируем все четыре навыка: говорение, письмо, аудирование и чтение. Все проблемы и сложные задания разбираются и объясняются на уроке. К экзаменам мы делаем пробные тесты в реальном формате (Goethe, telc, ÖSD, TestDaF, DTZ) с подробным разбором письма и говорения.",
    uz: "To'rtta ko'nikmaning barchasini rivojlantiramiz: gapirish, yozish, tinglash va o'qish. Barcha muammolar va qiyin topshiriqlar darsda muhokama qilinadi va tushuntiriladi. Imtihonlarga haqiqiy formatdagi sinov testlari bilan tayyorlaymiz (Goethe, telc, ÖSD, TestDaF, DTZ), yozish va gapirish bo'yicha batafsil izoh beramiz.",
    de: "Wir trainieren alle vier Fertigkeiten: Sprechen, Schreiben, Hören und Lesen. Alle Probleme und schwierigen Aufgaben werden im Unterricht besprochen und erklärt. Für Prüfungen machen wir Modelltests im echten Format (Goethe, telc, ÖSD, TestDaF, DTZ), mit ausführlichem Feedback zu Schreiben und Sprechen.",
  },

  "faq.free.q": { en: "What can I use for free?", ru: "Чем можно пользоваться бесплатно?", uz: "Nimalardan bepul foydalanish mumkin?", de: "Was kann ich kostenlos nutzen?" },
  "faq.free.a": {
    en: "The trial lesson, Sophie's level check, flashcards and practice chat, our speaking clubs with guests who live in Germany, and our Telegram channel with materials and exam tips.\nSome special functions of the learning app are for course students only.",
    ru: "Пробный урок, тест на уровень, карточки и практический чат с Sophie, наши разговорные клубы с гостями, которые живут в Германии, и наш Telegram-канал с материалами и советами к экзаменам.\nНекоторые особые функции учебного приложения доступны только студентам курса.",
    uz: "Sinov darsi, Sophie bilan daraja testi, kartochkalar va mashq chati, Germaniyada yashovchi mehmonlar ishtirokidagi suhbat klublarimiz hamda materiallar va imtihon maslahatlari bor Telegram kanalimiz.\nO'quv ilovasining ba'zi maxsus funksiyalari faqat kurs o'quvchilari uchun.",
    de: "Die Probestunde, Sophies Einstufungstest, Karteikarten und Übungschat, unsere Sprachclubs mit Gästen, die in Deutschland leben, und unser Telegram-Kanal mit Materialien und Prüfungstipps.\nEinige besondere Funktionen der Lern-App sind nur für Kursteilnehmende.",
  },

  "faq.level.q": {
    en: "How do I find out my level before choosing a course?",
    ru: "Как узнать свой уровень перед выбором курса?",
    uz: "Kurs tanlashdan oldin darajamni qanday bilaman?",
    de: "Wie finde ich mein Niveau heraus, bevor ich einen Kurs wähle?",
  },
  "faq.level.a": {
    en: "Take the short level check with Sophie in Telegram. Then book the free trial lesson: the teacher confirms your level and your goal (exam, studies or work) and suggests a course.",
    ru: "Пройди короткий тест на уровень с Sophie в Telegram. Затем запишись на бесплатный пробный урок: преподаватель уточнит твой уровень и цель (экзамен, учёба или работа) и подскажет курс.",
    uz: "Telegramda Sophie bilan qisqa daraja testidan o'ting. So'ng bepul sinov darsiga yoziling: o'qituvchi darajangiz va maqsadingizni (imtihon, o'qish yoki ish) aniqlab, mos kursni tavsiya qiladi.",
    de: "Mach den kurzen Einstufungstest mit Sophie in Telegram. Dann buch die kostenlose Probestunde: Die Lehrkraft bestätigt dein Niveau und dein Ziel (Prüfung, Studium oder Arbeit) und schlägt dir einen Kurs vor.",
  },

  "faq.time.q": { en: "How long does it take to learn German from zero?", ru: "Сколько времени нужно, чтобы выучить немецкий с нуля?", uz: "Nemis tilini noldan o'rganish uchun qancha vaqt kerak?", de: "Wie lange dauert es, Deutsch von null zu lernen?" },
  "faq.time.a": {
    en: "At the usual pace, A1 to B1 takes 5–6 months and A1 to B2 6–8 months, certificate included. Our students can always finish faster if they want to: A1 in 2 months, A1 to B2 in 3 months, A1 to C1 in 8 months are real results of our students.",
    ru: "В обычном темпе от A1 до B1 уходит 5–6 месяцев, от A1 до B2 — 6–8 месяцев, включая сертификат. Но наши студенты всегда могут пройти быстрее, если хотят: A1 за 2 месяца, с A1 до B2 за 3 месяца, с A1 до C1 за 8 месяцев — это реальные результаты наших студентов.",
    uz: "Odatiy sur'atda sertifikat bilan birga A1 dan B1 gacha 5–6 oy, A1 dan B2 gacha 6–8 oy ketadi. Lekin o'quvchilarimiz xohlasa, har doim tezroq tugatishi mumkin: 2 oyda A1, 3 oyda A1 dan B2 gacha, 8 oyda A1 dan C1 gacha — bular o'quvchilarimizning haqiqiy natijalari.",
    de: "Im normalen Tempo dauert es von A1 bis B1 5–6 Monate und von A1 bis B2 6–8 Monate, mit Zertifikat. Unsere Lernenden können aber immer schneller fertig werden, wenn sie wollen: A1 in 2 Monaten, von A1 bis B2 in 3 Monaten, von A1 bis C1 in 8 Monaten sind echte Ergebnisse unserer Lernenden.",
  },

  "faq.price.q": { en: "How much does it cost?", ru: "Сколько это стоит?", uz: "Narxi qancha?", de: "Was kostet es?" },
  "faq.price.a": {
    en: "Group class {klasse}, private group {privatgruppe} (per person), one-to-one {privat}, per month. Every format has 12 lessons a month.",
    ru: "Группа — {klasse}, частная группа — {privatgruppe} (с человека), индивидуально — {privat}, в месяц. В каждом формате 12 уроков в месяц.",
    uz: "Guruh — {klasse}, xususiy guruh — {privatgruppe} (bir kishi uchun), yakka tartibda — {privat}, oyiga. Har bir formatda oyiga 12 ta dars.",
    de: "Gruppenkurs {klasse}, Privatgruppe {privatgruppe} (pro Person), Einzelunterricht {privat}, pro Monat. Jedes Format hat 12 Stunden im Monat.",
  },
  "faq.price.a.uz": {
    en: "Group class {klasse}, private group {privatgruppe} (per person), one-to-one {privat}, per month. Every format has 12 lessons a month.\nPrices are fixed in so'm. We review them once every 6 months.",
    ru: "Группа — {klasse}, частная группа — {privatgruppe} (с человека), индивидуально — {privat}, в месяц. В каждом формате 12 уроков в месяц.\nЦены зафиксированы в сумах. Мы пересматриваем их раз в 6 месяцев.",
    uz: "Guruh — {klasse}, xususiy guruh — {privatgruppe} (bir kishi uchun), yakka tartibda — {privat}, oyiga. Har bir formatda oyiga 12 ta dars.\nNarxlar so'mda belgilangan. Ularni 6 oyda bir marta qayta ko'rib chiqamiz.",
    de: "Gruppenkurs {klasse}, Privatgruppe {privatgruppe} (pro Person), Einzelunterricht {privat}, pro Monat. Jedes Format hat 12 Stunden im Monat.\nDie Preise sind in So'm festgelegt. Wir prüfen sie alle 6 Monate.",
  },

  "faq.refund.q": {
    en: "Does Uzbekistan pay back the exam fee?",
    ru: "Возвращает ли Узбекистан деньги за экзамен?",
    uz: "O'zbekiston imtihon pulini qaytaradimi?",
    de: "Erstattet Usbekistan die Prüfungsgebühr?",
  },
  "faq.refund.a": {
    en: "Yes. The state pays back 100% of the exam fee for an international language certificate, German included: Goethe-Zertifikat C1 or TestDaF with TDN 4. You must be a citizen of Uzbekistan and under 31 on the exam day, and apply on my.gov.uz within 180 days after you get the certificate.\nWe help you with the whole application, so you get your money back.",
    ru: "Да. Государство возвращает 100% стоимости экзамена за международный языковой сертификат, в том числе по немецкому: Goethe-Zertifikat C1 или TestDaF с TDN 4. Нужно быть гражданином Узбекистана младше 31 года на день экзамена и подать заявку на my.gov.uz в течение 180 дней после получения сертификата.\nМы помогаем со всей заявкой, чтобы ты вернул(а) свои деньги.",
    uz: "Ha. Davlat xalqaro til sertifikati uchun imtihon to'lovining 100% ini qaytaradi, nemis tili ham bunga kiradi: Goethe-Zertifikat C1 yoki TDN 4 bilan TestDaF. Imtihon kuni O'zbekiston fuqarosi va 31 yoshdan kichik bo'lishingiz, sertifikatni olganingizdan keyin 180 kun ichida my.gov.uz orqali ariza topshirishingiz kerak.\nPulingizni qaytarib olishingiz uchun arizaning barcha bosqichlarida yordam beramiz.",
    de: "Ja. Der Staat erstattet 100 % der Prüfungsgebühr für ein internationales Sprachzertifikat, auch für Deutsch: Goethe-Zertifikat C1 oder TestDaF mit TDN 4. Du musst am Prüfungstag usbekische Staatsbürgerin oder usbekischer Staatsbürger und unter 31 sein und den Antrag innerhalb von 180 Tagen nach Erhalt des Zertifikats auf my.gov.uz stellen.\nWir helfen dir beim ganzen Antrag, damit du dein Geld zurückbekommst.",
  },

  "faq.germany.q": {
    en: "Do you help with Studienkolleg, university or the visa?",
    ru: "Вы помогаете со Studienkolleg, университетом или визой?",
    uz: "Studienkolleg, universitet yoki viza bo'yicha yordam berasizmi?",
    de: "Helft ihr beim Studienkolleg, an der Uni oder beim Visum?",
  },
  "faq.germany.a": {
    en: "Yes: application documents for Ausbildung, Bachelor, Master or Studienkolleg, preparation for the Studienkolleg entrance exam (German and maths), and the visa step by step.",
    ru: "Да: документы для поступления на Ausbildung, бакалавриат, магистратуру или в Studienkolleg, подготовка к вступительному экзамену в Studienkolleg (немецкий и математика) и виза шаг за шагом.",
    uz: "Ha: Ausbildung, bakalavriat, magistratura yoki Studienkolleg uchun hujjatlar, Studienkolleg kirish imtihoniga tayyorlov (nemis tili va matematika) hamda viza — qadamma-qadam.",
    de: "Ja: Bewerbungsunterlagen für Ausbildung, Bachelor, Master oder Studienkolleg, Vorbereitung auf die Aufnahmeprüfung am Studienkolleg (Deutsch und Mathe) und das Visum Schritt für Schritt.",
  },

  "faq.switch.q": {
    en: "Can I switch between group and one-to-one?",
    ru: "Можно ли перейти из группы на индивидуальные занятия?",
    uz: "Guruhdan yakka tartibdagi darslarga o'tsam bo'ladimi?",
    de: "Kann ich zwischen Gruppe und Einzelunterricht wechseln?",
  },
  "faq.switch.a": {
    en: "Yes, switching between the group class, a private group and one-to-one is possible and easy. Just tell your teacher.",
    ru: "Да, перейти между группой, частной группой и индивидуальными занятиями можно легко. Просто скажи преподавателю.",
    uz: "Ha, guruh, xususiy guruh va yakka tartib o'rtasida o'tish mumkin va oson. O'qituvchingizga ayting, kifoya.",
    de: "Ja, der Wechsel zwischen Gruppenkurs, Privatgruppe und Einzelunterricht ist möglich und einfach. Sag einfach deiner Lehrkraft Bescheid.",
  },
});
