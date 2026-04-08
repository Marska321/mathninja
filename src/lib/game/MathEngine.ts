export type Difficulty = 'easy' | 'medium' | 'hard';

export interface MathProblem {
  question: string;
  answer: number;
  options: number[];
}

export function generateProblem(difficulty: Difficulty): MathProblem {
  let a, b, op;
  const ops = ['+', '-', '*'];
  
  switch (difficulty) {
    case 'easy':
      a = Math.floor(Math.random() * 10) + 1;
      b = Math.floor(Math.random() * 10) + 1;
      op = ops[Math.floor(Math.random() * 2)]; // Only + and -
      break;
    case 'medium':
      a = Math.floor(Math.random() * 20) + 5;
      b = Math.floor(Math.random() * 15) + 1;
      op = ops[Math.floor(Math.random() * 3)];
      break;
    case 'hard':
      a = Math.floor(Math.random() * 50) + 10;
      b = Math.floor(Math.random() * 20) + 5;
      op = ops[Math.floor(Math.random() * 3)];
      break;
  }

  let answer: number;
  if (op === '+') answer = a + b;
  else if (op === '-') answer = a - b;
  else answer = a * b;

  const question = `${a} ${op} ${b}`;
  
  // Generate 3 wrong options
  const options = new Set<number>([answer]);
  while (options.size < 4) {
    const offset = Math.floor(Math.random() * 10) - 5;
    const wrong = answer + (offset === 0 ? 1 : offset);
    if (wrong >= 0) options.add(wrong);
  }

  return {
    question,
    answer,
    options: Array.from(options).sort(() => Math.random() - 0.5)
  };
}
