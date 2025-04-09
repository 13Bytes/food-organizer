const editorTheme = {
  root: "prose p-4 border-2 rounded h-auto focus:outline-none focus-visible:border-black prose-headings:mb-4 prose-headings:mt-2",
    ltr: "ltr",
    rtl: "rtl",
    placeholder: "editor-placeholder",
    paragraph: "mb-2 relative",
    quote: "editor-quote",
    heading: {
      h1: "text-3xl font-extrabold text-base-content",
      h2: "text-2xl font-bold text-base-content",
      h3: "text-xl font-bold text-base-content",
      h4: "text-lg font-bold text-base-content",
      h5: "font-bold text-base-content",
    },
    list: {
      nested: {
        listitem: "pl-5 mt-2 space-y-1 list-decimal list-inside text-base-content",
      },
      ol: "max-w-md space-y-1 list-decimal list-inside text-base-content",
      ul: "max-w-md space-y-1 list-disc list-inside text-base-content",
      listitem: "text-base-content",
    },
    image: "editor-image",
    link: "font-medium text-primary hover:underline cursor-pointer",
    text: {
      bold: "font-bold",
      italic: "italic",
      overflowed: "editor-text-overflowed",
      hashtag: "editor-text-hashtag",
      underline: "underline",
      strikethrough: "line-through",
      underlineStrikethrough: "underline line-through",
      code: "font-mono text-[94%] bg-base-200 text-base-content p-1 rounded",
    },
    code: "bg-base-100 font-mono block py-2 px-8 leading-1 m-0 mt-2 mb-2 tab-2 overflow-x-auto relative before:absolute before:content-[attr(data-gutter)] before:bg-base-200 before:left-0 before:top-0 before:p-2 before:min-w-[25px] before:whitespace-pre-wrap before:text-right after:content-[attr(data-highlight-langrage)] after:right-3 after:absolute",
  };
  
  export default editorTheme;