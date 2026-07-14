import React from 'react';

const EmailSection: React.FC = () => {
  return (
    <div className="space-y-4">
      <h4 className="text-lg font-medium">Email</h4>
      <p className="text-sm text-gray-500">
        Email is managed by Firebase Authentication and is no longer stored in the application database.
      </p>
    </div>
  );
};

export default EmailSection; 
