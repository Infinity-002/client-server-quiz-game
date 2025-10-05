'use client';

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface QuizQuestion {
  questionNumber: number;
  questionText: string;
  options: string[];
}

export default function HomePage() {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<QuizQuestion | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [finalScore, setFinalScore] = useState<string | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  const ws = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!ws.current) return;

    ws.current.onmessage = (event) => {
      const message = event.data;

      const scoreMatch = message.match(/Your final score is: (.*?)\n/);
      if (scoreMatch) {
        setFinalScore(scoreMatch[1]);
        setCurrentQuestion(null);
        ws.current?.close();
        return;
      }

      // --- NEW LOGIC ---
      // Check for feedback first
      let feedbackMsg: string | null = null;
      if (message.startsWith("Correct!")) {
        feedbackMsg = "Correct!";
      } else if (message.startsWith("Wrong!")) {
        feedbackMsg = "Wrong!";
      }

      if (feedbackMsg) {
        setFeedback(feedbackMsg);

        // After showing feedback for 1.5 seconds, process the rest of the message for the next question
        setTimeout(() => {
          setFeedback(null);
          setSelectedAnswer(null); // Reset for the next question
          parseAndSetQuestion(message);
        }, 1500);
      } else {
        // If there's no feedback, it must be the first question
        parseAndSetQuestion(message);
      }
    };

    ws.current.onclose = () => {
      setIsConnected(false);
      if (!finalScore) { // Avoid showing error if quiz finished normally
        setError("Connection to server lost.");
      }
    };
    
    ws.current.onerror = (err) => {
      setError("Connection error. Could not connect to the quiz server.");
      console.error("WebSocket error:", err);
    };

  }, [ws.current, finalScore]);
  
  // Helper function to parse and set a new question
  const parseAndSetQuestion = (text: string) => {
    const questionMatch = /Q(\d+): ([\s\S]*?)\n  A\. (.*?)\n  B\. (.*?)\n  C\. (.*?)\n  D\. (.*?)\n/;
    const match = text.match(questionMatch);
    if (match) {
      setCurrentQuestion({
        questionNumber: parseInt(match[1]),
        questionText: match[2].trim(),
        options: [match[3].trim(), match[4].trim(), match[5].trim(), match[6].trim()],
      });
    }
  };

  const handleStartQuiz = () => {
    setError(null);
    setFinalScore(null);
    setCurrentQuestion(null);
    setSelectedAnswer(null);
    setFeedback(null);
    
    const socket = new WebSocket('ws://localhost:3001');
    ws.current = socket;
    
    socket.onopen = () => {
        setIsConnected(true);
    };
  };

  const handleAnswer = (option: string, choice: 'A' | 'B' | 'C' | 'D') => {
    if (feedback) return; // Prevent answering while feedback is shown
    setSelectedAnswer(option);
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(choice);
    }
  };

  const getButtonClass = (option: string) => {
    if (!feedback || selectedAnswer !== option) return '';
    return feedback === 'Correct!' ? 'bg-green-500 hover:bg-green-600' : 'bg-red-500 hover:bg-red-600';
  };
  
  const renderContent = () => {
    // Render logic remains largely the same, but with updated state names and button classes
    if (error) return <Alert variant="destructive"><AlertTitle>Error</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>;
    if (finalScore) {
         return (
            <Card className="w-full max-w-xl">
                <CardHeader><CardTitle className="text-3xl text-center">Quiz Complete!</CardTitle></CardHeader>
                <CardContent className="text-center">
                    <p className="text-xl mb-6">Your final score is:</p>
                    <p className="text-5xl font-bold mb-8">{finalScore}</p>
                    <Button size="lg" onClick={handleStartQuiz}>Play Again</Button>
                </CardContent>
            </Card>
         );
    }
    if (isConnected && currentQuestion) {
        return (
            <Card className="w-full max-w-xl">
                <CardHeader><CardTitle>Question {currentQuestion.questionNumber}</CardTitle></CardHeader>
                <CardContent>
                    <p className="text-xl mb-6 min-h-[6rem]">{currentQuestion.questionText}</p>
                    <div className="grid grid-cols-1 gap-4">
                        {currentQuestion.options.map((option, index) => (
                            <Button
                                key={index}
                                size="lg"
                                variant="outline"
                                className={`text-lg h-auto py-3 whitespace-normal justify-start ${getButtonClass(option)}`}
                                onClick={() => handleAnswer(option, String.fromCharCode(65 + index) as 'A'|'B'|'C'|'D')}
                                disabled={!!feedback}
                            >
                                {String.fromCharCode(65 + index)}. {option}
                            </Button>
                        ))}
                    </div>
                </CardContent>
            </Card>
        );
    }
    if (isConnected) {
         return <p className="text-xl">Connected. Waiting for question...</p>
    }
    return (
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-4">Welcome to the Quiz Game!</h1>
        <p className="text-lg text-muted-foreground mb-8">Click the button below to begin.</p>
        <Button size="lg" onClick={handleStartQuiz}>Start Quiz</Button>
      </div>
    );
  }

  return (
    <main className="flex flex-col items-center justify-center min-h-screen p-4">
      {renderContent()}
    </main>
  );
}