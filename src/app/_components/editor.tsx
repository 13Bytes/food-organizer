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
import type { Updater } from "@tanstack/react-form";
import { useEffect } from "react";
import editorTheme from "~/styles/editorTheme";

const EDITOR_NODES = [
    AutoLinkNode,
    CodeNode,
    HeadingNode,
    LinkNode,
    ListNode,
    ListItemNode,
    QuoteNode,
];

export default function Editor({ onChange, value }:
    {
        onChange: (updater: Updater<string>) => void,
        value: string
    }) {
    return (
        <div
            id="editor-wrapper"
            className={"prose prose-slate"}
        >
            <LexicalComposer initialConfig={{
                namespace: 'MyEditor',
                nodes: EDITOR_NODES,
                theme: editorTheme,
                onError: (error) => {
                    console.log(error);
                },
            }}>
                <RichTextPlugin
                    contentEditable={
                        <ContentEditable
                            spellCheck={false}
                        />
                    }
                    ErrorBoundary={LexicalErrorBoundary}
                />
                <OnChangePlugin onChange={onChange} value={value} />
                <HistoryPlugin />
                <MarkdownShortcutPlugin transformers={TRANSFORMERS} />
                <ListPlugin />
            </LexicalComposer>
        </div>
    );
}


function OnChangePlugin({ onChange, value }:
    {
        onChange: (updater: Updater<string>) => void,
        value: string
    }) {
    const [editor] = useLexicalComposerContext();

    useEffect(() => {
        return editor.registerUpdateListener(
            ({ editorState, dirtyElements, dirtyLeaves }) => {
                // // Don't update if nothing changed
                // if (dirtyElements.size === 0 && dirtyLeaves.size === 0) return;
                onChange(JSON.stringify(editorState))
            }
        );
    }, [editor, onChange]);

    useEffect(() => {
        editor.update(() => {
            $convertFromMarkdownString(value, TRANSFORMERS);
        })
    }, []);

    return null;
}
