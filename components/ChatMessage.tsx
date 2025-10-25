import React from 'react';
import { ChatMessage as Message } from '../types';
import { UserIcon, RobotIcon } from './icons';

// Helper component to render formatted model text
const FormattedModelResponse: React.FC<{ text: string }> = ({ text }) => {
  // Simple parser for **bold** and newlines
  const sections = text.split(/(\*\*.*?\*\*)/).filter(Boolean);

  return (
    <div>
      {sections.map((section, index) => {
        if (section.startsWith('**') && section.endsWith('**')) {
          return (
            <h3 key={index} className="font-bold text-text-dark mt-3 mb-1">
              {section.replace(/\*\*/g, '')}
            </h3>
          );
        }
        return (
          <div key={index} className="text-slate-600">
            {section.split('\n').map((line, i) => (
              <p key={i} className="mb-1">{line}</p>
            ))}
          </div>
        );
      })}
    </div>
  );
};

// FIX: Added ChatMessageProps interface definition.
interface ChatMessageProps {
  message: Message;
}

const ChatMessage: React.FC<ChatMessageProps> = ({ message }) => {
  const isUser = message.role === 'user';

  return (
    <div className={`flex items-start gap-4 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="flex-shrink-0 h-10 w-10 rounded-full bg-secondary flex items-center justify-center text-white shadow-md">
          <RobotIcon className="h-6 w-6" />
        </div>
      )}

      <div
        className={`rounded-xl p-4 max-w-2xl flex flex-col gap-2 ${
          isUser
            ? 'bg-primary text-white'
            : 'bg-white text-text-dark shadow-md'
        }`}
      >
        {message.parts.map((part, index) => {
          if (part.text) {
            return isUser ? (
              <p key={index}>{part.text}</p>
            ) : (
              <FormattedModelResponse key={index} text={part.text} />
            );
          }
          if (part.inlineData) {
            return (
              <img
                key={index}
                src={part.inlineData.data}
                alt="User upload"
                className="rounded-lg max-w-xs md:max-w-sm"
              />
            );
          }
          return null;
        })}
      </div>

      {isUser && (
        <div className="flex-shrink-0 h-10 w-10 rounded-full bg-slate-400 flex items-center justify-center text-white shadow-md">
          <UserIcon className="h-6 w-6" />
        </div>
      )}
    </div>
  );
};

export default ChatMessage;