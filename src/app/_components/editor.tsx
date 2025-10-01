"use client"

import type EditorJsType from '@editorjs/editorjs';
import type { OutputData, EditorConfig, API } from '@editorjs/editorjs';
import { useRef, useEffect, useState, type RefObject } from 'react';
import type { Updater } from "@tanstack/react-form";
import { upload } from '@vercel/blob/client';


const Editor = ({ onChange, value, readonly }:
  {
    onChange?: (updater: Updater<string>) => void,
    value: string | undefined,
    readonly?: boolean
  }) => {

  const editorRef = useRef<EditorJsType | null>(null);
  const holderRef = useRef<HTMLDivElement>(null);
  const isInitializedRef = useRef(false);
  const isInternalChangeRef = useRef(false);
  const [isClient, setIsClient] = useState(false);
  const [EditorJS, setEditorJS] = useState<{ EditorJSClass: typeof EditorJsType, tools: EditorConfig['tools'] } | null>(null);

  useEffect(() => {
    // Dynamically import EditorJS only on client side
    Promise.all([
      import('@editorjs/editorjs'),
      import('@editorjs/header'),
      import('@editorjs/list'),
      import('@editorjs/image')
    ]).then(([editorModule, headerModule, listModule, imageModule]) => {
      const EditorJSClass = editorModule.default;
      const Header = headerModule.default;
      const List = listModule.default;
      const ImageTool = imageModule.default;

      const tools = {
        header: Header,
        list: List,
        image: {
          class: ImageTool,
          config: {
            uploader: {
              async uploadByFile(file: File) {
                const blob = await upload(file.name, file, {
                  access: 'public',
                  handleUploadUrl: '/api/images/upload',
                });
                return {
                  success: 1,
                  file: {
                    url: blob.url,
                  },
                } as const;
              },
            },
          },
        }
      } as EditorConfig['tools'];

      setEditorJS({ EditorJSClass, tools });
      setIsClient(true);
    }).catch((error) => {
      console.error('Failed to load EditorJS:', error);
    });
  }, []);

  useEffect(() => {
    if (!!editorRef.current) return; // Already initialized
    if (!holderRef.current || !isClient || !EditorJS || isInitializedRef.current) return; // Everything is ready for initialization

    const initializeEditor = async (editorRef: RefObject<EditorJsType | null>, isInitializedRef: RefObject<boolean>, isInternalChangeRef: RefObject<boolean>) => {
      try {
        const { EditorJSClass, tools } = EditorJS;

        const editor = new EditorJSClass({
          holder: holderRef.current!,
          data: value ? JSON.parse(value) as OutputData : undefined,
          readOnly: readonly ?? false,
          tools,
          // eslint-disable-next-line @typescript-eslint/no-misused-promises
          onChange: async (api: API) => {
            try {
              isInternalChangeRef.current = true;
              const outputData = await api.saver.save();
              const jsonString = JSON.stringify(outputData);
              onChange?.(jsonString);
              // Reset the flag after a small delay to allow the value prop to update
              setTimeout(() => {
                isInternalChangeRef.current = false;
              }, 100);
            } catch (error) {
              console.error('EditorJS save error:', error);
              isInternalChangeRef.current = false;
            }
          },
        });

        editorRef.current = editor;
        isInitializedRef.current = true;
      } catch (error) {
        console.error('Failed to initialize EditorJS:', error);
      }
    };

    void initializeEditor(editorRef, isInitializedRef, isInternalChangeRef);
  }, [EditorJS, isClient, onChange, value, editorRef, holderRef, readonly]);

  useEffect(() => {
    // Only render content if it's an external change (not from the editor itself)
    if (editorRef.current && isInitializedRef.current && value && !isInternalChangeRef.current) {
      const currentValue = JSON.parse(value) as OutputData;
      if (currentValue.blocks) {
        (editorRef.current).render(currentValue).catch((error: unknown) => {
          console.error('Failed to render EditorJS data:', error);
        });
      }
    }
  }, [value]);

  if (!isClient) {
    return <div>Loading editor...</div>;
  }

  if (value === undefined) {
    return <div>Loading...</div>;
  }

  return (
    <div
      ref={holderRef}
      className='my-4 prose p-2 border-1 rounded-md w-auto'
    />
  );
};

export default Editor;