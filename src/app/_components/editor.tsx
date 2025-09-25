"use client"

import EditorJS, { type OutputData } from '@editorjs/editorjs';
import Header from '@editorjs/header';
import List from '@editorjs/list';
import ImageTool from '@editorjs/image';
import { useRef, useEffect } from 'react';
import type { Updater } from "@tanstack/react-form";


const Editor = ({ onChange, value, readonly }:
  {
    onChange?: (updater: Updater<string>) => void,
    value: string | undefined,
    readonly?: boolean
  }) => {

  const initEditor = (element: HTMLDivElement) => {
    const editor = new EditorJS({
      data: value ? JSON.parse(value) as OutputData : undefined,
      holder: element,
      readOnly: readonly ?? false,
      onReady: () => {
        ejInstance.current = editor;
      },
      autofocus: true,
      onChange: () => {
        editor.saver.save()
          .then((content) => {
            console.log(content);
            if (onChange) {
              onChange(JSON.stringify(content))
            }
          })
          .catch((err) => {
            console.error('Failed to save editor content', err);
          });
      },
      tools: {
        header: Header,
        list: List
      },
    });
    return editor
  };

  const ejInstance = useRef<EditorJS>(null);
  const ejElement = useRef<HTMLDivElement>(null);
  // This will run only once
  useEffect(() => {
    if (ejElement.current === null) return;
    if (ejInstance.current) return;
    ejInstance.current = initEditor(ejElement.current);
  }, [ejElement.current]);

  return (<>
    <div
      ref={ejElement}
      className='my-4 prose p-2 border-1 rounded-md w-auto'
    >
    </div>
  </>)
}

export default Editor