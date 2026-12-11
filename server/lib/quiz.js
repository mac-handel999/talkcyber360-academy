export function sanitizeQuestions(questions) {
  return questions.map(({ id, prompt, choices, explanation, sort_order }) => ({
    id,
    prompt,
    choices,
    explanation,
    sort_order,
  }))
}
