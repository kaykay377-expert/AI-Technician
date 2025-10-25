import React from 'react';

const suggestions = [
  "Show me the part location",
  "Is this safe to fix myself?",
  "What tools do I need?",
  "Explain the error code in simple terms",
];

interface SuggestionChipsProps {
    onSuggestionClick: (suggestion: string) => void;
}

const SuggestionChips: React.FC<SuggestionChipsProps> = ({ onSuggestionClick }) => {
  return (
    <div className="flex flex-wrap gap-2 my-4">
      {suggestions.map((text, index) => (
        <button
          key={index}
          onClick={() => onSuggestionClick(text)}
          className="px-4 py-2 text-sm bg-primary/10 text-primary font-semibold rounded-full hover:bg-primary hover:text-white transition-all duration-200 ease-in-out border border-primary/20"
        >
          {text}
        </button>
      ))}
    </div>
  );
};

export default SuggestionChips;