"use client";
import { CodeNode } from "@lexical/code";
import { AutoLinkNode, LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { $convertFromMarkdownString, TRANSFORMERS } from "@lexical/markdown";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";

import type { Updater } from "@tanstack/react-form";
import { use, useEffect, useState } from "react";
import editorTheme from "~/styles/editorTheme";
import type { EditorState, LexicalEditor } from "lexical";

const EDITOR_NODES = [
  AutoLinkNode,
  CodeNode,
  HeadingNode,
  LinkNode,
  ListNode,
  ListItemNode,
  QuoteNode,
];

export default function Editor({ onChange, value, readonly }:
  {
    onChange?: (updater: Updater<string>) => void,
    value: string,
    readonly?: boolean
  }) {

  const [pushedValue, setPushedValue] = useState("")

  const handleChange = (editorState: EditorState, editor: LexicalEditor, tags: Set<string>) => {
    const stateValue = JSON.stringify(editorState.toJSON())
    setPushedValue(stateValue)
    if (onChange) {
      onChange(stateValue)
    }
  }

  return (
    <div
      id="editor-wrapper"
      className={"prose prose-slate"}
    >
      <LexicalComposer initialConfig={{
        namespace: 'MyEditor',
        nodes: EDITOR_NODES,
        theme: editorTheme,
        editable: !readonly,
        onError: (error) => {
          console.log(error);
        },
        editorState: (editor: LexicalEditor) => {
          editor.setEditorState(editor.parseEditorState(value))
        }
      }}
      >
        <RichTextPlugin
          contentEditable={
            <ContentEditable
              spellCheck={false}
            />
          }
          ErrorBoundary={LexicalErrorBoundary}
        />
        <OnChangePlugin onChange={handleChange} ignoreSelectionChange={true} />
        <HistoryPlugin />
        <MarkdownShortcutPlugin transformers={TRANSFORMERS} />
        <ListPlugin />
        <UpdatePlugin value={value} pushedValue={pushedValue} />
      </LexicalComposer>
    </div>
  );
}

const UpdatePlugin = ({ value, pushedValue }: { value: string, pushedValue: string }) => {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    if (pushedValue !== value) {
      try {
        const newState = editor.parseEditorState(value)
        editor.setEditorState(newState)
      } catch (e) {
        console.error('Failed to update editor state:', e)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return null
};