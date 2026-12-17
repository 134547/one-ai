import { ToolWorkspace, LANG, type Tool } from '../components/ToolRunner';
import { QuizTool, FlashcardTool } from '../components/StudyTools';
import DictionaryTool from '../components/DictionaryTool';

const topicTool = (id: string, label: string, focus: string, placeholder: string, desc?: string): Tool => ({
  id, label, desc,
  fields: [{ key: 'q', label: 'Your question or topic', type: 'textarea', placeholder }, { ...LANG, label: 'Explain in' }, { key: 'level', label: 'Level', type: 'select', options: ['Beginner', 'School', 'High school', 'University'], def: 'School' }],
  instructions: `You are a patient, friendly tutor. ${focus} Teach step by step with simple examples, then end with 3 short practice questions (answers hidden under a "Answers" heading).`,
  build: (v) => `Level: ${v.level}. Respond in ${v.language}.\n\n${v.q}`,
});

const groups = [
  {
    name: 'Homework', tools: [
      topicTool('hw-solve', 'Solve step by step', 'Solve the exercise fully, showing every step and the reasoning.', 'Paste the homework question…'),
      topicTool('hw-explain', 'Explain concept', 'Explain the concept clearly with analogies and examples.', 'e.g. What is photosynthesis?'),
      topicTool('hw-practice', 'Practice questions', 'Create 10 graded practice questions with worked answers at the end.', 'Topic, e.g. Fractions'),
      topicTool('hw-revise', 'Revision notes', 'Create concise revision notes: key points, definitions, formulas, mnemonics, and a summary table.', 'Chapter or topic to revise'),
    ],
  },
  {
    name: 'English', tools: [
      { id: 'dict', label: 'Dictionary (free)', custom: DictionaryTool },
      topicTool('en-grammar', 'Grammar & Tenses', 'Focus on English grammar and tenses with structure formulas and tables of examples.', 'e.g. Present perfect vs past simple'),
      topicTool('en-voice', 'Active / Passive', 'Convert and explain active and passive voice with rules for each tense.', 'Sentences to convert, or a question'),
      topicTool('en-vocab', 'Vocabulary', 'Teach vocabulary: meaning, pronunciation hint, synonyms, antonyms, example sentences, and translation.', 'Words or a theme, e.g. travel'),
      topicTool('en-write', 'Writing & Speaking', 'Check the learner\'s sentences/paragraph, correct mistakes with explanations, and suggest better phrasing. For speaking practice, give dialogue prompts.', 'Write your sentences or ask for a speaking exercise'),
    ],
  },
  {
    name: 'Arabic', tools: [
      topicTool('ar-nahw', 'Nahw', 'Teach Arabic Nahw (syntax): i\'rab, cases, sentence types, with fully vowelled Arabic examples and analysis.', 'e.g. Explain mubtada and khabar'),
      topicTool('ar-sarf', 'Sarf', 'Teach Arabic Sarf (morphology): verb forms, patterns (awzan), conjugation tables with harakat.', 'e.g. Conjugate كَتَبَ in all forms'),
      topicTool('ar-read', 'Reading & Translation', 'Help with Arabic reading and translation: give vowelled text, transliteration, word-by-word meaning, and full translation.', 'Arabic text or a topic for a reading passage'),
    ],
  },
  {
    name: 'Urdu', tools: [
      topicTool('ur-grammar', 'Urdu Grammar', 'Teach Urdu grammar (qawaid) with examples in Urdu script and Roman Urdu.', 'e.g. اسم کی اقسام'),
      topicTool('ur-write', 'Writing & Translation', 'Help with Urdu writing, reading, vocabulary, and translation, correcting mistakes kindly.', 'Text to translate or check'),
    ],
  },
  {
    name: 'Mathematics', tools: [
      topicTool('math-solve', 'Math solver', 'Solve mathematics problems step by step using LaTeX ($...$, $$...$$). Verify the final answer.', 'e.g. Solve 3x + 7 = 22, or find the area of a circle with r = 5'),
      topicTool('math-formula', 'Formulas', 'List and explain the relevant formulas with LaTeX, when to use each, and one worked example each.', 'e.g. Geometry formulas for Class 9'),
    ],
  },
  { name: 'Exam tools', tools: [{ id: 'quiz', label: 'MCQ / Quiz', custom: QuizTool }, { id: 'cards', label: 'Flashcards', custom: FlashcardTool },
    topicTool('test', 'Practice test', 'Create a full practice test with sections (MCQ, short, long answers), marks, and an answer key with explanations at the end.', 'Subject and chapters')] },
];

export default function StudentPage() {
  return <ToolWorkspace groups={groups} />;
}
