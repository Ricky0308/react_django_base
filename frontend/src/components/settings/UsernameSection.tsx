import { useSelector } from 'react-redux';
import { RootState } from '../../store'; // Adjust the import path as necessary

const UsernameSection: React.FC = () => {
  const firebaseUid = useSelector((state: RootState) => state.auth.user?.firebase_uid);
  return (
    <div className="space-y-4">
      <h4 className="text-lg font-medium">Firebase UID</h4>
      <p className="text-sm text-gray-700">{firebaseUid || 'Not authenticated'}</p>
      <p className="text-sm text-gray-500">
        Username is no longer stored in the application database.
      </p>
    </div>
  );
};

export default UsernameSection; 
