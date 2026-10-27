import {
  BloomLevel,
  DifficultyLevel,
  Medium,
  Prisma,
  PrismaClient,
  QuestionStatus,
  QuestionType,
} from "@prisma/client";

const prisma = new PrismaClient();

const SCHOOL_SLUG = "vdvsgen";
const TEACHER_EMAIL = "amrut@yopmail.com";

type ChapterSeed = {
  name: string;
  order: number;
  topics: string[];
};

const HINDI_11_CHAPTERS: ChapterSeed[] = [
  {
    name: "कंप्यूटर का परिचय",
    order: 1,
    topics: [
      "कंप्यूटर संगठन और आर्किटेक्चर",
      "CPU, मेमोरी, इनपुट और आउटपुट डिवाइस",
      "कंप्यूटर की पीढ़ियाँ",
      "सॉफ़्टवेयर के प्रकार: सिस्टम, एप्लिकेशन और यूटिलिटी",
    ],
  },
  {
    name: "संख्या पद्धतियाँ और कोड",
    order: 2,
    topics: [
      "द्विआधारी, अष्टाधारी, दशमलव और षोडश आधारी पद्धतियाँ",
      "संख्या पद्धतियों का रूपांतरण",
      "द्विआधारी अंकगणित और 1s/2s पूरक",
      "कैरेक्टर एन्कोडिंग: ASCII, UNICODE, ISCII",
    ],
  },
  {
    name: "ऑपरेटिंग सिस्टम की अवधारणाएँ",
    order: 3,
    topics: [
      "ऑपरेटिंग सिस्टम की भूमिका",
      "प्रोसेस प्रबंधन और मल्टीटास्किंग",
      "मेमोरी प्रबंधन और फ़ाइल सिस्टम",
      "ऑपरेटिंग सिस्टम के प्रकार: Windows, Linux, Android",
    ],
  },
  {
    name: "एल्गोरिदम और फ़्लोचार्ट",
    order: 4,
    topics: [
      "समस्या समाधान की पद्धति",
      "एल्गोरिदम की परिभाषा और विशेषताएँ",
      "फ़्लोचार्ट के प्रतीक और डिज़ाइन",
      "निर्णय और लूपिंग लॉजिक",
    ],
  },
  {
    name: "प्रोग्रामिंग का परिचय (C++ / Python)",
    order: 5,
    topics: [
      "प्रोग्रामिंग का इतिहास और मूल बातें",
      "प्रोग्राम की संरचना",
      "टोकन: कीवर्ड, आइडेंटिफ़ायर, लिटरल",
      "चर और डेटा टाइप",
      "ऑपरेटर और एक्सप्रेशन",
    ],
  },
  {
    name: "कंट्रोल स्टेटमेंट्स",
    order: 6,
    topics: [
      "शर्तीय कथन (if, if-else, nested if)",
      "पुनरावृत्ति कथन (for, while)",
      "Break, Continue और Pass",
      "नेस्टेड लूप",
    ],
  },
  {
    name: "फ़ंक्शन्स और मॉड्यूल",
    order: 7,
    topics: [
      "बिल्ट-इन और यूज़र-डिफ़ाइंड फ़ंक्शन्स",
      "फ़ंक्शन पैरामीटर और रिटर्न वैल्यू",
      "वेरिएबल का स्कोप (लोकल और ग्लोबल)",
      "मॉड्यूल इम्पोर्ट करना",
    ],
  },
  {
    name: "डेटा स्ट्रक्चर: स्ट्रिंग्स, सूचियाँ / ऐरे",
    order: 8,
    topics: [
      "स्ट्रिंग ऑपरेशन और मेथड्स",
      "सूची बनाना, इंडेक्सिंग और स्लाइसिंग",
      "सूची ऑपरेशन और बिल्ट-इन मेथड्स",
      "ट्यूपल और डिक्शनरी",
    ],
  },
  {
    name: "वेब डिज़ाइनिंग की मूल बातें (HTML और CSS)",
    order: 9,
    topics: [
      "HTML टैग का परिचय",
      "HTML दस्तावेज़ की संरचना",
      "टेक्स्ट फ़ॉर्मेटिंग, सूचियाँ, टेबल और फ़ॉर्म",
      "CSS स्टाइलिंग का परिचय",
    ],
  },
  {
    name: "डेटाबेस प्रबंधन प्रणाली (DBMS)",
    order: 10,
    topics: [
      "डेटाबेस और DBMS की अवधारणा",
      "रिलेशनल डेटा मॉडल (RDBMS)",
      "की: प्राइमरी की, कैंडिडेट की, फ़ॉरेन की",
      "SQL का परिचय",
    ],
  },
  {
    name: "साइबर सुरक्षा और नैतिकता",
    order: 11,
    topics: [
      "डिजिटल फुटप्रिंट और साइबर सुरक्षा",
      "मैलवेयर के प्रकार (वायरस, वर्म, ट्रोजन, रैनसमवेयर)",
      "साइबर अपराध, फ़िशिंग और साइबर बुलिंग",
      "IT अधिनियम और बौद्धिक संपदा अधिकार",
    ],
  },
];

const HINDI_12_CHAPTERS: ChapterSeed[] = [
  {
    name: "ऑब्जेक्ट ओरिएंटेड प्रोग्रामिंग (OOP) की अवधारणाएँ",
    order: 1,
    topics: [
      "OOP बनाम प्रोसीजरल प्रोग्रामिंग",
      "मूल अवधारणाएँ: ऑब्जेक्ट, क्लास, एनकैप्सुलेशन, एब्स्ट्रैक्शन",
      "इनहेरिटेंस, पॉलीमॉर्फिज़्म और डायनामिक बाइंडिंग",
      "OOP के लाभ",
    ],
  },
  {
    name: "क्लास और ऑब्जेक्ट",
    order: 2,
    topics: [
      "क्लास परिभाषित करना और ऑब्जेक्ट बनाना",
      "डेटा मेंबर और मेंबर फ़ंक्शन",
      "कंस्ट्रक्टर और डिस्ट्रक्टर",
      "एक्सेस स्पेसिफ़ायर (Private, Public, Protected)",
    ],
  },
  {
    name: "इनहेरिटेंस और पॉलीमॉर्फिज़्म",
    order: 3,
    topics: [
      "बेस क्लास और डेरिव्ड क्लास",
      "इनहेरिटेंस के प्रकार",
      "फ़ंक्शन ओवरलोडिंग और मेथड ओवरराइडिंग",
      "एब्स्ट्रैक्ट क्लास और इंटरफ़ेस",
    ],
  },
  {
    name: "डेटा स्ट्रक्चर: स्टैक, क्यू, ट्री",
    order: 4,
    topics: [
      "स्टैक ऑपरेशन (Push, Pop, Peek)",
      "क्यू ऑपरेशन (Enqueue, Dequeue)",
      "ट्री टर्मिनोलॉजी और बाइनरी सर्च ट्री",
      "सर्चिंग और सॉर्टिंग एल्गोरिदम",
    ],
  },
  {
    name: "फ़ाइल हैंडलिंग",
    order: 5,
    topics: [
      "डेटा पदानुक्रम और फ़ाइल संगठन",
      "टेक्स्ट फ़ाइल बनाम बाइनरी फ़ाइल",
      "फ़ाइल खोलना, पढ़ना, लिखना और बंद करना",
      "रैंडम एक्सेस फ़ाइल ऑपरेशन",
    ],
  },
  {
    name: "डेटाबेस अवधारणाएँ और SQL",
    order: 6,
    topics: [
      "SQL डेटा टाइप और DDL कमांड",
      "DML कमांड (INSERT, UPDATE, DELETE, SELECT)",
      "SQL फ़ंक्शन्स",
      "GROUP BY, HAVING और ORDER BY",
      "SQL जॉइन्स",
    ],
  },
  {
    name: "कंप्यूटर नेटवर्क और इंटरनेट",
    order: 7,
    topics: [
      "नेटवर्क के प्रकार (LAN, MAN, WAN, PAN)",
      "नेटवर्क टोपोलॉजी",
      "ट्रांसमिशन मीडिया",
      "नेटवर्क डिवाइस (Hub, Switch, Router, Gateway)",
      "IP एड्रेसिंग, DNS और प्रोटोकॉल",
    ],
  },
  {
    name: "JavaScript के साथ क्लाइंट साइड स्क्रिप्टिंग",
    order: 8,
    topics: [
      "JavaScript का परिचय",
      "HTML में JavaScript जोड़ना",
      "वेरिएबल, डेटा टाइप और ऑपरेटर",
      "कंट्रोल स्ट्रक्चर और फ़ंक्शन",
      "DOM और इवेंट हैंडलिंग",
      "JavaScript से फ़ॉर्म वैलिडेशन",
    ],
  },
  {
    name: "ई-कॉमर्स और साइबर सुरक्षा",
    order: 9,
    topics: [
      "ई-कॉमर्स बिज़नेस मॉडल (B2B, B2C, C2C)",
      "इलेक्ट्रॉनिक पेमेंट सिस्टम",
      "सुरक्षा खतरे और फ़ायरवॉल",
      "SSL, एन्क्रिप्शन और डिजिटल सिग्नेचर",
      "साइबर कानून और बौद्धिक संपदा अधिकार",
    ],
  },
];

async function ensureChapter(subjectId: string, seed: ChapterSeed) {
  const chapter = await prisma.chapter.upsert({
    where: { subjectId_name: { subjectId, name: seed.name } },
    update: { order: seed.order, medium: Medium.HINDI },
    create: {
      subjectId,
      name: seed.name,
      order: seed.order,
      medium: Medium.HINDI,
    },
  });

  const topics = [];
  for (let index = 0; index < seed.topics.length; index += 1) {
    const name = seed.topics[index];
    const topic = await prisma.topic.upsert({
      where: { chapterId_name: { chapterId: chapter.id, name } },
      update: { order: index + 1 },
      create: { chapterId: chapter.id, name, order: index + 1 },
    });
    topics.push(topic);
  }

  return { chapter, topics };
}

async function upsertQuestion(data: Prisma.QuestionUncheckedCreateInput) {
  const existing = await prisma.question.findUnique({ where: { code: data.code } });
  if (existing && existing.schoolId !== data.schoolId) {
    throw new Error(`Question code ${data.code} already belongs to another school.`);
  }
  if (existing) {
    await prisma.question.update({ where: { code: data.code }, data });
    return;
  }
  await prisma.question.create({ data });
}

async function main() {
  const school = await prisma.school.findUnique({
    where: { slug: SCHOOL_SLUG },
    select: { id: true },
  });
  if (!school) {
    throw new Error(`School ${SCHOOL_SLUG} was not found.`);
  }

  const teacher = await prisma.user.findUnique({
    where: { email: TEACHER_EMAIL },
    select: { id: true, schoolId: true, role: true },
  });
  if (!teacher || teacher.schoolId !== school.id || teacher.role !== "TEACHER") {
    throw new Error(`Teacher ${TEACHER_EMAIL} was not found in ${SCHOOL_SLUG}.`);
  }

  const classes = await prisma.classLevel.findMany({
    where: { schoolId: school.id, name: { in: ["Std 11", "Std 12"] } },
    select: { id: true, name: true },
  });
  const class11 = classes.find((item) => item.name === "Std 11");
  const class12 = classes.find((item) => item.name === "Std 12");
  if (!class11 || !class12) {
    throw new Error("Std 11 and Std 12 classes are required.");
  }

  const english11 = await prisma.subject.findFirst({
    where: {
      schoolId: school.id,
      classLevelId: class11.id,
      medium: Medium.ENGLISH,
      code: "COMPUTER-SCIENCE",
    },
  });
  const english12 = await prisma.subject.findFirst({
    where: {
      schoolId: school.id,
      classLevelId: class12.id,
      medium: Medium.ENGLISH,
      code: "COMPUTER-SCIENCE",
    },
  });
  const gujarati11 = await prisma.subject.findFirst({
    where: {
      schoolId: school.id,
      classLevelId: class11.id,
      medium: Medium.GUJARATI,
      code: "COMPUTER-SCIENCE",
    },
  });
  const gujarati12 = await prisma.subject.findFirst({
    where: {
      schoolId: school.id,
      classLevelId: class12.id,
      medium: Medium.GUJARATI,
      code: "COMPUTER-SCIENCE",
    },
  });
  if (!english11 || !english12 || !gujarati11 || !gujarati12) {
    throw new Error("English and Gujarati Computer Science subjects are required.");
  }

  const hindi11 = await prisma.subject.upsert({
    where: {
      classLevelId_name_medium: {
        classLevelId: class11.id,
        name: "कंप्यूटर विज्ञान",
        medium: Medium.HINDI,
      },
    },
    update: { code: "COMPUTER-SCIENCE" },
    create: {
      schoolId: school.id,
      classLevelId: class11.id,
      name: "कंप्यूटर विज्ञान",
      code: "COMPUTER-SCIENCE",
      medium: Medium.HINDI,
    },
  });
  const hindi12 = await prisma.subject.upsert({
    where: {
      classLevelId_name_medium: {
        classLevelId: class12.id,
        name: "कंप्यूटर विज्ञान",
        medium: Medium.HINDI,
      },
    },
    update: { code: "COMPUTER-SCIENCE" },
    create: {
      schoolId: school.id,
      classLevelId: class12.id,
      name: "कंप्यूटर विज्ञान",
      code: "COMPUTER-SCIENCE",
      medium: Medium.HINDI,
    },
  });

  for (const subjectId of [hindi11.id, hindi12.id]) {
    await prisma.teacherSubject.upsert({
      where: { teacherId_subjectId: { teacherId: teacher.id, subjectId } },
      update: {},
      create: { teacherId: teacher.id, subjectId },
    });
  }

  await prisma.school.update({
    where: { id: school.id },
    data: { mediums: [Medium.ENGLISH, Medium.GUJARATI, Medium.HINDI] },
  });

  const hindi11Taxonomy = new Map<string, Awaited<ReturnType<typeof ensureChapter>>>();
  for (const seed of HINDI_11_CHAPTERS) {
    hindi11Taxonomy.set(seed.name, await ensureChapter(hindi11.id, seed));
  }
  const hindi12Taxonomy = new Map<string, Awaited<ReturnType<typeof ensureChapter>>>();
  for (const seed of HINDI_12_CHAPTERS) {
    hindi12Taxonomy.set(seed.name, await ensureChapter(hindi12.id, seed));
  }

  const english11Numbers = await prisma.chapter.findFirst({
    where: { subjectId: english11.id, name: "Number Systems and Codes" },
    select: { id: true, topics: { select: { id: true, name: true } } },
  });
  const english11Software = await prisma.chapter.findFirst({
    where: { subjectId: english11.id, name: "Introduction to Computers" },
    select: { id: true, topics: { select: { id: true, name: true } } },
  });
  const gujarati11Numbers = await prisma.chapter.findFirst({
    where: { subjectId: gujarati11.id, name: "સંખ્યા પદ્ધતિઓ અને કોડ્સ" },
    select: { id: true, topics: { select: { id: true, name: true } } },
  });
  const gujarati11Software = await prisma.chapter.findFirst({
    where: { subjectId: gujarati11.id, name: "કમ્પ્યુટર પરિચય" },
    select: { id: true, topics: { select: { id: true, name: true } } },
  });
  const english12Oop = await prisma.chapter.findFirst({
    where: { subjectId: english12.id, name: "Object Oriented Programming (OOP) Concepts" },
    select: { id: true, topics: { select: { id: true, name: true } } },
  });
  const gujarati12Oop = await prisma.chapter.findFirst({
    where: {
      subjectId: gujarati12.id,
      name: "ઓબ્જેક્ટ ઓરિએન્ટેડ પ્રોગ્રામિંગ (OOP) કન્સેપ્ટ્સ",
    },
    select: { id: true, topics: { select: { id: true, name: true } } },
  });
  const english12Sql = await prisma.chapter.findFirst({
    where: {
      subjectId: english12.id,
      name: "Database Concepts and Structured Query Language (SQL)",
    },
    select: { id: true, topics: { select: { id: true, name: true } } },
  });
  const gujarati12Sql = await prisma.chapter.findFirst({
    where: { subjectId: gujarati12.id, name: "ડેટાબેઝ કન્સેપ્ટ્સ અને SQL" },
    select: { id: true, topics: { select: { id: true, name: true } } },
  });

  const h11Numbers = hindi11Taxonomy.get("संख्या पद्धतियाँ और कोड");
  const h11Software = hindi11Taxonomy.get("कंप्यूटर का परिचय");
  const h12Oop = hindi12Taxonomy.get("ऑब्जेक्ट ओरिएंटेड प्रोग्रामिंग (OOP) की अवधारणाएँ");
  const h12Sql = hindi12Taxonomy.get("डेटाबेस अवधारणाएँ और SQL");

  if (
    !english11Numbers ||
    !english11Software ||
    !gujarati11Numbers ||
    !gujarati11Software ||
    !english12Oop ||
    !gujarati12Oop ||
    !english12Sql ||
    !gujarati12Sql ||
    !h11Numbers ||
    !h11Software ||
    !h12Oop ||
    !h12Sql
  ) {
    throw new Error("Required taxonomy could not be resolved.");
  }

  const topic = (chapter: { topics: { id: string; name: string }[] }, name: string) => {
    const match = chapter.topics.find((item) => item.name === name);
    if (!match) {
      throw new Error(`Topic ${name} was not found.`);
    }
    return match.id;
  };

  const common = {
    schoolId: school.id,
    status: QuestionStatus.APPROVED,
    createdByAi: false,
    isActive: true,
    tags: ["seed:teacher-bank"],
  };

  await upsertQuestion({
    ...common,
    code: "970001",
    subjectId: english11.id,
    chapterId: english11Numbers.id,
    topicId: topic(english11Numbers, "Conversion between number systems"),
    medium: Medium.ENGLISH,
    questionType: QuestionType.MCQ,
    difficulty: DifficultyLevel.EASY,
    bloomLevel: BloomLevel.APPLY,
    marks: 1,
    questionText: "Convert the binary number $1011_2$ to decimal.",
    options: {
      choices: [
        { label: "A", text: "$11_{10}$", isCorrect: false },
        { label: "B", text: "$13_{10}$", isCorrect: true },
        { label: "C", text: "$9_{10}$", isCorrect: false },
        { label: "D", text: "$15_{10}$", isCorrect: false },
      ],
    },
    answerKey: "B",
    explanation:
      "$1011_2 = 1 \\times 2^3 + 0 \\times 2^2 + 1 \\times 2^1 + 1 \\times 2^0 = 8 + 0 + 2 + 1 = 13$.",
    previousYearTag: "GSEB 2023",
    translationGroupId: "seed-tg-1011",
  });

  await upsertQuestion({
    ...common,
    code: "970002",
    subjectId: gujarati11.id,
    chapterId: gujarati11Numbers.id,
    topicId: topic(gujarati11Numbers, "સંખ્યા પદ્ધતિઓનું રૂપાંતરણ"),
    medium: Medium.GUJARATI,
    questionType: QuestionType.MCQ,
    difficulty: DifficultyLevel.EASY,
    bloomLevel: BloomLevel.APPLY,
    marks: 1,
    questionText: "દ્વિઅંગી સંખ્યા $1011_2$ ને દશાંશમાં રૂપાંતરિત કરો.",
    options: {
      choices: [
        { label: "A", text: "$11_{10}$", isCorrect: false },
        { label: "B", text: "$13_{10}$", isCorrect: true },
        { label: "C", text: "$9_{10}$", isCorrect: false },
        { label: "D", text: "$15_{10}$", isCorrect: false },
      ],
    },
    answerKey: "B",
    explanation:
      "$1011_2 = 1 \\times 2^3 + 0 \\times 2^2 + 1 \\times 2^1 + 1 \\times 2^0 = 8 + 0 + 2 + 1 = 13$.",
    previousYearTag: "GSEB 2023",
    translationGroupId: "seed-tg-1011",
  });

  await upsertQuestion({
    ...common,
    code: "970003",
    subjectId: hindi11.id,
    chapterId: h11Numbers.chapter.id,
    topicId: topic(h11Numbers, "संख्या पद्धतियों का रूपांतरण"),
    medium: Medium.HINDI,
    questionType: QuestionType.MCQ,
    difficulty: DifficultyLevel.EASY,
    bloomLevel: BloomLevel.APPLY,
    marks: 1,
    questionText: "द्विआधारी संख्या $1011_2$ को दशमलव में बदलिए।",
    options: {
      choices: [
        { label: "A", text: "$11_{10}$", isCorrect: false },
        { label: "B", text: "$13_{10}$", isCorrect: true },
        { label: "C", text: "$9_{10}$", isCorrect: false },
        { label: "D", text: "$15_{10}$", isCorrect: false },
      ],
    },
    answerKey: "B",
    explanation:
      "$1011_2 = 1 \\times 2^3 + 0 \\times 2^2 + 1 \\times 2^1 + 1 \\times 2^0 = 8 + 0 + 2 + 1 = 13$.",
    previousYearTag: "GSEB 2023",
  });

  await upsertQuestion({
    ...common,
    code: "970004",
    subjectId: english11.id,
    chapterId: english11Software.id,
    topicId: topic(english11Software, "Software types: System, Application and Utility software"),
    medium: Medium.ENGLISH,
    questionType: QuestionType.SHORT_ANSWER,
    difficulty: DifficultyLevel.EASY,
    bloomLevel: BloomLevel.UNDERSTAND,
    marks: 2,
    questionText:
      "State the difference between system software and application software. Give one example of each.",
    answerKey:
      "System software manages the computer's hardware and provides a platform for other programs, e.g. Windows. Application software helps users perform specific tasks, e.g. a word processor.",
    explanation:
      "System software is the interface between hardware and applications. Application software is designed for end-user tasks.",
    translationGroupId: "seed-tg-software",
  });

  await upsertQuestion({
    ...common,
    code: "970005",
    subjectId: gujarati11.id,
    chapterId: gujarati11Software.id,
    topicId: topic(gujarati11Software, "સોફ્ટવેરના પ્રકારો: સિસ્ટમ, એપ્લિકેશન અને યુટિલિટી"),
    medium: Medium.GUJARATI,
    questionType: QuestionType.SHORT_ANSWER,
    difficulty: DifficultyLevel.EASY,
    bloomLevel: BloomLevel.UNDERSTAND,
    marks: 2,
    questionText:
      "સિસ્ટમ સોફ્ટવેર અને એપ્લિકેશન સોફ્ટવેર વચ્ચેનો તફાવત જણાવો. દરેકનું એક ઉદાહરણ આપો.",
    answerKey:
      "સિસ્ટમ સોફ્ટવેર કમ્પ્યુટરના હાર્ડવેરનું સંચાલન કરે છે અને અન્ય પ્રોગ્રામ માટે પ્લેટફોર્મ પૂરું પાડે છે, જેમ કે Windows. એપ્લિકેશન સોફ્ટવેર વપરાશકર્તાને ચોક્કસ કાર્ય કરવામાં મદદ કરે છે, જેમ કે વર્ડ પ્રોસેસર.",
    explanation:
      "સિસ્ટમ સોફ્ટવેર હાર્ડવેર અને એપ્લિકેશન વચ્ચેનો સેતુ છે. એપ્લિકેશન સોફ્ટવેર અંતિમ વપરાશકર્તાના કાર્ય માટે બનાવવામાં આવે છે.",
    translationGroupId: "seed-tg-software",
  });

  await upsertQuestion({
    ...common,
    code: "970006",
    subjectId: hindi11.id,
    chapterId: h11Software.chapter.id,
    topicId: topic(h11Software, "सॉफ़्टवेयर के प्रकार: सिस्टम, एप्लिकेशन और यूटिलिटी"),
    medium: Medium.HINDI,
    questionType: QuestionType.SHORT_ANSWER,
    difficulty: DifficultyLevel.EASY,
    bloomLevel: BloomLevel.UNDERSTAND,
    marks: 2,
    questionText:
      "सिस्टम सॉफ़्टवेयर और एप्लिकेशन सॉफ़्टवेयर में क्या अंतर है? प्रत्येक का एक उदाहरण दीजिए।",
    answerKey:
      "सिस्टम सॉफ़्टवेयर कंप्यूटर के हार्डवेयर का प्रबंधन करता है और अन्य प्रोग्रामों के लिए प्लेटफ़ॉर्म देता है, जैसे Windows. एप्लिकेशन सॉफ़्टवेयर उपयोगकर्ता के विशिष्ट कार्यों में मदद करता है, जैसे वर्ड प्रोसेसर.",
    explanation:
      "सिस्टम सॉफ़्टवेयर हार्डवेयर और एप्लिकेशन के बीच सेतु का काम करता है. एप्लिकेशन सॉफ़्टवेयर अंतिम उपयोगकर्ता के कार्यों के लिए बनाया जाता है.",
  });

  await upsertQuestion({
    ...common,
    code: "970007",
    subjectId: english12.id,
    chapterId: english12Oop.id,
    topicId: topic(english12Oop, "Basic concepts: Objects, Classes, Encapsulation, Abstraction"),
    medium: Medium.ENGLISH,
    questionType: QuestionType.MCQ,
    difficulty: DifficultyLevel.EASY,
    bloomLevel: BloomLevel.UNDERSTAND,
    marks: 1,
    questionText:
      "Which OOP principle hides internal implementation details and exposes only the necessary interface?",
    options: {
      choices: [
        { label: "A", text: "Encapsulation", isCorrect: true },
        { label: "B", text: "Inheritance", isCorrect: false },
        { label: "C", text: "Polymorphism", isCorrect: false },
        { label: "D", text: "Compilation", isCorrect: false },
      ],
    },
    answerKey: "A",
    explanation:
      "Encapsulation bundles data and methods and restricts direct access to internal state. Abstraction exposes a simplified interface.",
    translationGroupId: "seed-tg-encapsulation",
  });

  await upsertQuestion({
    ...common,
    code: "970008",
    subjectId: gujarati12.id,
    chapterId: gujarati12Oop.id,
    topicId: topic(gujarati12Oop, "મૂળભૂત સંકલ્પનાઓ: ઓબ્જેક્ટ, ક્લાસ, એનકેપ્સ્યુલેશન, એબ્સ્ટ્રેક્શન"),
    medium: Medium.GUJARATI,
    questionType: QuestionType.MCQ,
    difficulty: DifficultyLevel.EASY,
    bloomLevel: BloomLevel.UNDERSTAND,
    marks: 1,
    questionText:
      "કયો OOP સિદ્ધાંત આંતરિક અમલીકરણની વિગતો છુપાવે છે અને ફક્ત જરૂરી ઇન્ટરફેસ બહાર દર્શાવે છે?",
    options: {
      choices: [
        { label: "A", text: "એનકેપ્સ્યુલેશન", isCorrect: true },
        { label: "B", text: "ઇનહેરિટન્સ", isCorrect: false },
        { label: "C", text: "પોલિમોર્ફિઝમ", isCorrect: false },
        { label: "D", text: "કમ્પાઇલેશન", isCorrect: false },
      ],
    },
    answerKey: "A",
    explanation:
      "એનકેપ્સ્યુલેશન ડેટા અને મેથડને એકસાથે રાખે છે અને આંતરિક સ્થિતિની સીધી ઍક્સેસ મર્યાદિત કરે છે.",
    translationGroupId: "seed-tg-encapsulation",
  });

  await upsertQuestion({
    ...common,
    code: "970009",
    subjectId: hindi12.id,
    chapterId: h12Oop.chapter.id,
    topicId: topic(h12Oop, "मूल अवधारणाएँ: ऑब्जेक्ट, क्लास, एनकैप्सुलेशन, एब्स्ट्रैक्शन"),
    medium: Medium.HINDI,
    questionType: QuestionType.MCQ,
    difficulty: DifficultyLevel.EASY,
    bloomLevel: BloomLevel.UNDERSTAND,
    marks: 1,
    questionText:
      "कौन-सा OOP सिद्धांत आंतरिक कार्यान्वयन का विवरण छिपाता है और केवल आवश्यक इंटरफ़ेस दिखाता है?",
    options: {
      choices: [
        { label: "A", text: "एनकैप्सुलेशन", isCorrect: true },
        { label: "B", text: "इनहेरिटेंस", isCorrect: false },
        { label: "C", text: "पॉलीमॉर्फिज़्म", isCorrect: false },
        { label: "D", text: "कंपाइलेशन", isCorrect: false },
      ],
    },
    answerKey: "A",
    explanation:
      "एनकैप्सुलेशन डेटा और मेथड्स को एक साथ रखता है और आंतरिक स्थिति तक सीधी पहुँच सीमित करता है.",
  });

  await upsertQuestion({
    ...common,
    code: "970010",
    subjectId: english12.id,
    chapterId: english12Sql.id,
    topicId: topic(english12Sql, "DML commands (INSERT, UPDATE, DELETE, SELECT)"),
    medium: Medium.ENGLISH,
    questionType: QuestionType.SHORT_ANSWER,
    difficulty: DifficultyLevel.MEDIUM,
    bloomLevel: BloomLevel.APPLY,
    marks: 2,
    questionText:
      "Write an SQL query to display the names of all students whose marks are greater than 80 from the table `students`.",
    answerKey: "SELECT name FROM students WHERE marks > 80;",
    explanation:
      "`SELECT` chooses the name column, `FROM` names the table, and `WHERE` filters rows by marks.",
    previousYearTag: "GSEB 2024",
    translationGroupId: "seed-tg-sql",
  });

  await upsertQuestion({
    ...common,
    code: "970011",
    subjectId: gujarati12.id,
    chapterId: gujarati12Sql.id,
    topicId: topic(gujarati12Sql, "DML કમાન્ડ્સ (INSERT, UPDATE, DELETE, SELECT)"),
    medium: Medium.GUJARATI,
    questionType: QuestionType.SHORT_ANSWER,
    difficulty: DifficultyLevel.MEDIUM,
    bloomLevel: BloomLevel.APPLY,
    marks: 2,
    questionText:
      "`students` ટેબલમાંથી 80 થી વધુ માર્ક્સ ધરાવતા બધા વિદ્યાર્થીઓના નામ દર્શાવવા માટે SQL ક્વેરી લખો.",
    answerKey: "SELECT name FROM students WHERE marks > 80;",
    explanation:
      "`SELECT` નામ કૉલમ પસંદ કરે છે, `FROM` ટેબલનું નામ આપે છે અને `WHERE` માર્ક્સ પ્રમાણે પંક્તિઓ ફિલ્ટર કરે છે.",
    previousYearTag: "GSEB 2024",
    translationGroupId: "seed-tg-sql",
  });

  await upsertQuestion({
    ...common,
    code: "970012",
    subjectId: hindi12.id,
    chapterId: h12Sql.chapter.id,
    topicId: topic(h12Sql, "DML कमांड (INSERT, UPDATE, DELETE, SELECT)"),
    medium: Medium.HINDI,
    questionType: QuestionType.SHORT_ANSWER,
    difficulty: DifficultyLevel.MEDIUM,
    bloomLevel: BloomLevel.APPLY,
    marks: 2,
    questionText:
      "`students` टेबल से उन सभी विद्यार्थियों के नाम दिखाने के लिए SQL क्वेरी लिखिए जिनके अंक 80 से अधिक हैं।",
    answerKey: "SELECT name FROM students WHERE marks > 80;",
    explanation:
      "`SELECT` नाम कॉलम चुनता है, `FROM` टेबल का नाम देता है, और `WHERE` अंकों के आधार पर पंक्तियों को फ़िल्टर करता है.",
    previousYearTag: "GSEB 2024",
  });

  await upsertQuestion({
    ...common,
    code: "970013",
    subjectId: english11.id,
    chapterId: english11Numbers.id,
    topicId: topic(english11Numbers, "Binary, Octal, Decimal and Hexadecimal systems"),
    medium: Medium.ENGLISH,
    questionType: QuestionType.MATCH_THE_FOLLOWING,
    difficulty: DifficultyLevel.EASY,
    bloomLevel: BloomLevel.REMEMBER,
    marks: 2,
    questionText: "Match the following number systems with their bases.",
    options: {
      pairs: [
        { left: "Binary", right: "2" },
        { left: "Octal", right: "8" },
        { left: "Decimal", right: "10" },
        { left: "Hexadecimal", right: "16" },
      ],
    },
    answerKey: "Binary → 2, Octal → 8, Decimal → 10, Hexadecimal → 16",
    explanation:
      "The base of a number system is the number of distinct digits it uses.",
    translationGroupId: "seed-tg-bases",
  });

  await upsertQuestion({
    ...common,
    code: "970014",
    subjectId: gujarati11.id,
    chapterId: gujarati11Numbers.id,
    topicId: topic(gujarati11Numbers, "દ્વિઅંગી (Binary), અષ્ટકી (Octal), દશાંશ અને હેક્ઝાડેસિમલ"),
    medium: Medium.GUJARATI,
    questionType: QuestionType.MATCH_THE_FOLLOWING,
    difficulty: DifficultyLevel.EASY,
    bloomLevel: BloomLevel.REMEMBER,
    marks: 2,
    questionText: "સંખ્યા પદ્ધતિઓને તેમના આધાર સાથે જોડો.",
    options: {
      pairs: [
        { left: "દ્વિઅંગી (Binary)", right: "2" },
        { left: "અષ્ટકી (Octal)", right: "8" },
        { left: "દશાંશ (Decimal)", right: "10" },
        { left: "હેક્ઝાડેસિમલ", right: "16" },
      ],
    },
    answerKey: "દ્વિઅંગી → 2, અષ્ટકી → 8, દશાંશ → 10, હેક્ઝાડેસિમલ → 16",
    explanation:
      "સંખ્યા પદ્ધતિનો આધાર તેમાં વપરાતા અલગ અંકોની સંખ્યા છે.",
    translationGroupId: "seed-tg-bases",
  });

  await upsertQuestion({
    ...common,
    code: "970015",
    subjectId: hindi11.id,
    chapterId: h11Numbers.chapter.id,
    topicId: topic(h11Numbers, "द्विआधारी, अष्टाधारी, दशमलव और षोडश आधारी पद्धतियाँ"),
    medium: Medium.HINDI,
    questionType: QuestionType.MATCH_THE_FOLLOWING,
    difficulty: DifficultyLevel.EASY,
    bloomLevel: BloomLevel.REMEMBER,
    marks: 2,
    questionText: "संख्या पद्धतियों को उनके आधार से मिलाइए।",
    options: {
      pairs: [
        { left: "द्विआधारी (Binary)", right: "2" },
        { left: "अष्टाधारी (Octal)", right: "8" },
        { left: "दशमलव (Decimal)", right: "10" },
        { left: "षोडश आधारी", right: "16" },
      ],
    },
    answerKey: "द्विआधारी → 2, अष्टाधारी → 8, दशमलव → 10, षोडश आधारी → 16",
    explanation:
      "संख्या पद्धति का आधार उसमें प्रयुक्त अलग-अलग अंकों की संख्या है.",
  });

  await upsertQuestion({
    ...common,
    code: "970016",
    subjectId: english11.id,
    chapterId: english11Numbers.id,
    topicId: topic(english11Numbers, "Binary arithmetic and 1's/2's complement"),
    medium: Medium.ENGLISH,
    questionType: QuestionType.MCQ,
    difficulty: DifficultyLevel.MEDIUM,
    bloomLevel: BloomLevel.APPLY,
    marks: 1,
    questionText: "Simplify: $\\frac{2^8}{2^5}$.",
    options: {
      choices: [
        { label: "A", text: "$2^2 = 4$", isCorrect: false },
        { label: "B", text: "$2^3 = 8$", isCorrect: true },
        { label: "C", text: "$2^4 = 16$", isCorrect: false },
        { label: "D", text: "$2^{13}$", isCorrect: false },
      ],
    },
    answerKey: "B",
    explanation:
      "When dividing powers with the same base, subtract the exponents: $\\frac{2^8}{2^5} = 2^{8-5} = 2^3 = 8$.",
    translationGroupId: "seed-tg-powers",
  });

  await upsertQuestion({
    ...common,
    code: "970017",
    subjectId: gujarati11.id,
    chapterId: gujarati11Numbers.id,
    topicId: topic(gujarati11Numbers, "દ્વિઅંગી ગણતરીઓ અને 1s/2s કોમ્પ્લિમેન્ટ"),
    medium: Medium.GUJARATI,
    questionType: QuestionType.MCQ,
    difficulty: DifficultyLevel.MEDIUM,
    bloomLevel: BloomLevel.APPLY,
    marks: 1,
    questionText: "સરળ કરો: $\\frac{2^8}{2^5}$.",
    options: {
      choices: [
        { label: "A", text: "$2^2 = 4$", isCorrect: false },
        { label: "B", text: "$2^3 = 8$", isCorrect: true },
        { label: "C", text: "$2^4 = 16$", isCorrect: false },
        { label: "D", text: "$2^{13}$", isCorrect: false },
      ],
    },
    answerKey: "B",
    explanation:
      "સમાન આધાર ધરાવતી ઘાતોને ભાગતી વખતે ઘાતાંક બાદ કરો: $\\frac{2^8}{2^5} = 2^{8-5} = 2^3 = 8$.",
    translationGroupId: "seed-tg-powers",
  });

  await upsertQuestion({
    ...common,
    code: "970018",
    subjectId: hindi11.id,
    chapterId: h11Numbers.chapter.id,
    topicId: topic(h11Numbers, "द्विआधारी अंकगणित और 1s/2s पूरक"),
    medium: Medium.HINDI,
    questionType: QuestionType.MCQ,
    difficulty: DifficultyLevel.MEDIUM,
    bloomLevel: BloomLevel.APPLY,
    marks: 1,
    questionText: "सरल कीजिए: $\\frac{2^8}{2^5}$.",
    options: {
      choices: [
        { label: "A", text: "$2^2 = 4$", isCorrect: false },
        { label: "B", text: "$2^3 = 8$", isCorrect: true },
        { label: "C", text: "$2^4 = 16$", isCorrect: false },
        { label: "D", text: "$2^{13}$", isCorrect: false },
      ],
    },
    answerKey: "B",
    explanation:
      "समान आधार वाली घातों को भाग देते समय घातांक घटाइए: $\\frac{2^8}{2^5} = 2^{8-5} = 2^3 = 8$.",
  });

  const count = await prisma.question.count({
    where: { schoolId: school.id, tags: { has: "seed:teacher-bank" } },
  });
  console.log(`Seed complete. ${count} teacher-bank questions are available.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
