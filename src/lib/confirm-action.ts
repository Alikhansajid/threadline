"use client";

// Called only from event handlers. Native modal focus handling includes Escape and focus return.
export function confirmAction(message: string, action: string, destructive = false): Promise<boolean> {
  if (document.querySelector("dialog[data-confirm-action][open]")) return Promise.resolve(false);
  return new Promise(resolve => {
    const dialog = document.createElement("dialog");
    dialog.dataset.confirmAction = "";
    dialog.className = "fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm";
    const title = document.createElement("h2");
    title.id = "threadline-action-title";
    title.className = "text-xl font-bold tracking-tight text-slate-950";
    title.textContent = action+"?";
    dialog.setAttribute("aria-labelledby",title.id);
    const description = document.createElement("p");
    description.id = "threadline-action-description";
    description.className = "my-4 wrap-anywhere text-sm leading-6 text-slate-700";
    description.textContent = message;
    dialog.setAttribute("aria-describedby",description.id);
    const controls = document.createElement("div");
    controls.className = "flex flex-wrap justify-end gap-2 text-sm font-semibold";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "rounded-xl border border-slate-200 px-4 py-3 text-slate-800 hover:bg-slate-50";
    cancel.textContent = "Cancel";
    cancel.autofocus = true;
    cancel.onclick = () => dialog.close("cancel");
    const confirm = document.createElement("button");
    confirm.type = "button";
    confirm.className = "rounded-xl px-4 py-3 text-white " + (destructive ? "bg-red-700 hover:bg-red-800" : "bg-emerald-800 hover:bg-emerald-900");
    confirm.textContent = action;
    confirm.onclick = () => dialog.close("ok");
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue === "ok");
    };
    controls.append(cancel,confirm);
    dialog.append(title,description,controls);
    document.body.append(dialog);
    dialog.showModal();
  });
}
