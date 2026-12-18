import StartupManager from "./StartupManager";

// What launches when you log in, on which days and within which time window.
export default function Tab() {
  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col">
      <div className="min-h-0 flex-1">
        <StartupManager />
      </div>
    </div>
  );
}

// A pane as well as a tab, as every tool can be; and so the phone's + offers it too.
export const PaneView = () => <Tab />;

// Its tab on Deck's phone app: the programs and a screen for each, drawn for a phone (mobile/Mobile.tsx).
export { Mobile } from "./mobile/Mobile";
