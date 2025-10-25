import React from 'react';
import { 
  WashingMachineIcon
} from './icons';

const Header: React.FC = () => {
  return (
    <header className="bg-gradient-to-r from-primary to-accent text-text-light shadow-md p-4 flex items-center shrink-0">
      <div className="bg-white/20 p-2 rounded-full">
        <WashingMachineIcon className="h-8 w-8 text-white" />
      </div>
      <h1 className="text-xl md:text-2xl font-bold tracking-tight ml-4">Laundry & Dry Cleaning AI Technician</h1>
    </header>
  );
};

export default Header;