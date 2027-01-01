"use client";

import {useLayoutEffect, useRef, type ReactNode} from "react";

export function WorkspaceDialog({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    dialog.focus({preventScroll:true});
    dialog.scrollTop=0;
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} aria-label={title} onCancel={event=>{
    event.preventDefault();
    onClose();
  }} className="tl-dialog">
    {children}
  </dialog>;
}
