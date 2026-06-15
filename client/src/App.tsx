import "./App.css";

import { useState, useEffect } from "react";
import { MessageProcessor } from "@a2ui/web_core/v0_9";
import { A2uiSurface, basicCatalog } from "@a2ui/react/v0_9";

// TODO: example - https://github.com/a2ui-project/a2ui/blob/main/samples/client/react/shell/src/App.tsx

export default function App() {
  // 1. Create the processor and feed it messages.
  const [processor] = useState(() => {
    const p = new MessageProcessor([basicCatalog], (action) => {
      console.log("User action:", action);
      fetch("http://localhost:3000/api/a2ui-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: "v0.9", action }),
      }).catch((err) => console.error("Failed to send action:", err));
    });
    // p.processMessages(sampleAgentMessages);
    return p;
  });

  // 2. Set up listeners to keep the UI up to date as messages arrive.
  const [surfaces, setSurfaces] = useState(() =>
    Array.from(processor.model.surfacesMap.values()),
  );
  useEffect(() => {
    console.log("basicCatalog.id", basicCatalog.id);
    const sync = () =>
      setSurfaces(Array.from(processor.model.surfacesMap.values()));

    const createdSub = processor.onSurfaceCreated(sync);
    const deletedSub = processor.onSurfaceDeleted(sync);

    return () => {
      createdSub.unsubscribe();
      deletedSub.unsubscribe();
    };
  }, [processor]);

  /**
   * Connect to the server and start streaming messages
   * the a2ui protocol json is sent into the processor,
   * when it sees createSurface, it fires the onSurfaceCreated event, and the UI updates
   * when it sees updateCmponent or updateModel, A2uiSurface will update internally and cause a re-render
   * @param userMsg Optional message to send to the server
   */
  const handleConnectToServer = (userMsg?: string) => {
    const url = userMsg
      ? `http://localhost:3000/api/a2ui-stream?msg=${encodeURIComponent(userMsg)}`
      : "http://localhost:3000/api/a2ui-stream";
    const eventSource = new EventSource(url);
    eventSource.onmessage = (event) => {
      const message = JSON.parse(event.data);
      processor.processMessages([message]);
    };
    eventSource.onerror = () => {
      eventSource.close();
    };
  };

  // 3. Render every surface the agent has created.
  return (
    <div className="a2ui-container">
      <button
        onClick={() => handleConnectToServer("Hello from user")}
        style={{ backgroundColor: "lightblue" }}
        // style={{ backgroundColor: "blue", color: "white", padding: "10px" }}
      >
        Connect to Server
      </button>
      {surfaces.length === 0 && <div>Waiting for agent...</div>}
      {surfaces.map((surface) => (
        <A2uiSurface key={surface.id} surface={surface} />
      ))}
    </div>
  );
}
