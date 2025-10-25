
import React from 'react';
import { UploadedFile } from '../types';
import { FileTextIcon, Trash2Icon } from './icons';

interface FileListProps {
  files: UploadedFile[];
  onRemoveFile: (fileName: string) => void;
}

const FileList: React.FC<FileListProps> = ({ files, onRemoveFile }) => {
  return (
    <div>
      <h2 className="text-xl font-semibold text-brand-dark mb-4 border-b pb-2">
        Service Manuals
      </h2>
      {files.length === 0 ? (
        <div className="text-center text-gray-500 p-6 bg-white rounded-lg border-2 border-dashed">
          <FileTextIcon className="h-10 w-10 mx-auto text-gray-400 mb-2" />
          <p>Upload PDF manuals to include them in the troubleshooting analysis.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {files.map((file) => (
            <li
              key={file.name}
              className="flex items-center justify-between bg-white p-3 rounded-md shadow-sm border border-gray-200"
            >
              <div className="flex items-center min-w-0">
                <FileTextIcon className="h-5 w-5 text-brand-primary mr-3 flex-shrink-0" />
                <span className="text-sm text-gray-700 truncate" title={file.name}>
                  {file.name}
                </span>
              </div>
              <button
                onClick={() => onRemoveFile(file.name)}
                className="ml-2 p-1 text-gray-400 hover:text-red-600 rounded-full hover:bg-red-100 transition-colors"
                aria-label={`Remove ${file.name}`}
              >
                <Trash2Icon className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default FileList;
