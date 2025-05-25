import type { ComponentProps } from "react";

export default function LoadingIndicator(props: {className?: ComponentProps<'div'>['className'] }) {
  return <div className={`justify-self-center mt-20 w-full flex justify-center ${props.className}`}>
    <span className="loading loading-dots loading-xl"></span>
  </div>
}