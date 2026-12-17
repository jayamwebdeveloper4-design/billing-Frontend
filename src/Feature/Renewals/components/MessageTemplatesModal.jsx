import React, { useState, useEffect } from 'react';
import { FileText, X } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../../UI/Components/Button';
import InputFeild from '../../../UI/Components/InputFeild';
import { useSaveTemplateMutation } from '../../../Redux/Template';

export const MessageTemplatesModal = ({
  isOpen,
  onClose,
  templates = {},
  onTemplatesUpdated,
}) => {
  const [saveTemplateMutation, { isLoading: isSaving }] = useSaveTemplateMutation();
  const [activeTab, setActiveTab] = useState('Renewal');
  const [tempSubject, setTempSubject] = useState('');
  const [tempContent, setTempContent] = useState('');

  useEffect(() => {
    if (isOpen) {
      setActiveTab('Renewal');
      setTempSubject(templates?.Renewal?.subject || '');
      setTempContent(templates?.Renewal?.content || '');
    }
  }, [isOpen, templates]);

  if (!isOpen) return null;

  const handleSelectTab = (tab) => {
    setActiveTab(tab);
    setTempSubject(templates?.[tab]?.subject || '');
    setTempContent(templates?.[tab]?.content || '');
  };

  const handleSave = async () => {
    try {
      await saveTemplateMutation({
        name: activeTab,
        subject: tempSubject,
        content: tempContent,
      }).unwrap();
      toast.success(`${activeTab} template saved!`);
      if (onTemplatesUpdated) {
        onTemplatesUpdated({
          ...templates,
          [activeTab]: { subject: tempSubject, content: tempContent },
        });
      }
      onClose();
    } catch (err) {
      toast.error('Failed to save template');
    }
  };

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-[620px] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-[#0052cc]" />
            <h3 className="text-base font-bold text-gray-900">Message Templates</h3>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon={X}
            onClick={onClose}
            className="!w-8 !h-8 !p-0 !rounded-full text-gray-500"
          />
        </div>

        {/* Template Tabs */}
        <div className="flex items-center gap-2 px-6 pt-4 border-b border-gray-100">
          {['Renewal', 'Expired', 'Deletion', 'Payment'].map((tab) => (
            <Button
              key={tab}
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleSelectTab(tab)}
              className={`!pb-2.5 !pt-1 !px-3 !rounded-none text-xs font-bold border-b-2 !ring-0 !ring-offset-0 hover:!bg-transparent ${
                activeTab === tab
                  ? 'border-[#0052cc] text-[#0052cc]'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              {tab}
            </Button>
          ))}
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-4">
          <InputFeild
            label="Subject"
            type="text"
            value={tempSubject}
            onChange={(e) => setTempSubject(e.target.value)}
            inputClassName="!bg-gray-50 !border-gray-200 !rounded-xl font-semibold text-gray-800 focus:!border-blue-500 focus:!bg-white"
            placeholder="Enter email subject..."
          />

          <InputFeild
            label="Template Content"
            as="textarea"
            rows={8}
            value={tempContent}
            onChange={(e) => setTempContent(e.target.value)}
            inputClassName="!bg-gray-50 !border-gray-200 !rounded-xl !p-3.5 !text-xs text-gray-800 font-mono leading-relaxed focus:!border-blue-500 focus:!bg-white"
            placeholder="Enter template body (supports [Customer Name], [Service Name], etc.)..."
          />
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-xs font-bold text-gray-600 hover:!bg-gray-200"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            loading={isSaving}
            className="rounded-xl px-5 py-2 font-semibold text-xs"
          >
            Save Template
          </Button>
        </div>
      </div>
    </div>
  );
};

export default MessageTemplatesModal;

