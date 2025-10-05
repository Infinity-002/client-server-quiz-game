export interface QuizQuestion {
  questionNumber: number;
  questionText: string;
  options: string[];
  result: 'Correct!' | 'Wrong!';
}

export interface QuizResult {
  questions: QuizQuestion[];
  finalScore: string;
}

// This function parses the raw text from the C server into structured data
function parseTranscript(transcript: string): QuizResult {
  const questions: QuizQuestion[] = [];
  let finalScore = "N/A";

  // Regex to capture each question block (question, options, and result)
  const questionBlockRegex = /Q(\d+): ([\s\S]*?)\n  A\. (.*?)\n  B\. (.*?)\n  C\. (.*?)\n  D\. (.*?)\nYour Answer \(A\/B\/C\/D\): (Correct!|Wrong!)/g;
  
  let match;
  while ((match = questionBlockRegex.exec(transcript)) !== null) {
    questions.push({
      questionNumber: parseInt(match[1]),
      questionText: match[2].trim(),
      options: [match[3].trim(), match[4].trim(), match[5].trim(), match[6].trim()],
      result: match[7] as 'Correct!' | 'Wrong!',
    });
  }

  // Regex to capture the final score
  const finalScoreRegex = /Your final score is: (.*?)\n/;
  const scoreMatch = transcript.match(finalScoreRegex);
  if (scoreMatch) {
    finalScore = scoreMatch[1];
  }

  return { questions, finalScore };
}


// This function now fetches AND parses the data
export async function fetchAndParseQuiz(): Promise<QuizResult> {
  try {
    const response = await fetch('http://localhost:3001/api/quiz');

    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }

    const data = await response.json();
    if (!data.transcript) {
        throw new Error("Invalid data format from server.");
    }
    
    // Parse the raw transcript before returning
    return parseTranscript(data.transcript);

  } catch (error) {
    console.error("Failed to fetch quiz data:", error);
    throw new Error("Could not connect to the quiz server. Make sure the C server and Node bridge are running.");
  }
}