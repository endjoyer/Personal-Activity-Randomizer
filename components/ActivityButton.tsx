import React from 'react';

interface ActivityButtonProps {
  disabled?: boolean;
  onClick: () => void;
  label: string;
}

const ActivityButton: React.FC<ActivityButtonProps> = ({ onClick, label, disabled }) => {
  return (
    <button
      className={`bg-gradient-to-tr from-green-500 to-blue-400 text-white shadow-lg hover:opacity-90 min-w-28 text-white font-bold py-2 px-4 rounded transition-transform duration-300 focus:outline-none`}
      type="button"
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </button>
  );
};

export default React.memo(ActivityButton);
