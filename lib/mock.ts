export type Msg = { role: "user" | "assistant"; text: string; error?: boolean; mock?: boolean; truncated?: boolean; notice?: string; sources?: import("./evidence").Source[]; refs?: string[] };
export type Chat = { id: number; title: string; messages: Msg[] };
export const starters = ["Teach me the fundamentals of research", "Help me identify a research problem",
  "Guide me through a literature review", "Help me develop a research methodology"];
export const stages = [
  ["Research Fundamentals", "Learn what makes a study systematic and testable."],
  ["Problem Identification", "Describe a specific issue that is worth studying."],
  ["Literature Review", "Find, compare and synthesise existing work."],
  ["Research Gap", "Establish what remains unanswered, with evidence."],
  ["Research Questions", "Write focused, answerable questions."],
  ["Methodology", "Choose a design that fits the questions."],
  ["Data Collection and Analysis", "Gather data ethically and analyse it openly."],
  ["Manuscript Development", "Report methods, findings and limits clearly."],
  ["Publication Preparation", "Vet journals and prepare for peer review."],
];
export const reply = String.raw`**Demonstration response.** No AI model is connected, so this text is the same for every question.

### From topic to question

1. Name the population or setting.
2. Name what you want to understand.
3. Check that you can realistically collect evidence.

| Broad topic | Focused question |
|---|---|
| Online learning | How does weekly feedback relate to course completion among adult learners? |

A sample mean is written as

$$\bar{x} = \frac{1}{n}\sum_{i=1}^{n} x_i$$

Which topic are you curious about?`;

export const questions = ["What makes a study systematic?", "Is my problem specific enough to study?", "How do I plan a literature search?",
  "What evidence would show this is a real gap?", "Is my research question answerable?", "Which design fits my question?",
  "How will I collect and analyse data ethically?", "How should I structure my manuscript?", "How do I check that a journal is trustworthy?"];
