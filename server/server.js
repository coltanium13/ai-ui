import Fastify from "fastify";
import cors from "@fastify/cors";

const fastify = Fastify({
  logger: true,
});

await fastify.register(cors, { origin: true });

const activeConnections = new Map();
let connectionCounter = 0;

fastify.get("/api/a2ui-stream", (request, reply) => {
  const userMsg = request.query.msg;
  console.log("Client connected to stream with message:", userMsg);

  const raw = reply.raw;
  raw.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "Access-Control-Allow-Origin": "*",
  });

  // Send initial messages with a delay to simulate streaming
  let count = 0;
  const interval = setInterval(() => {
    if (count < sampleAgentMessages.length) {
      let msg = sampleAgentMessages[count];

      if (userMsg && msg.updateDataModel?.surfaceId === "main-chat") {
        msg = {
          ...msg,
          updateDataModel: {
            ...msg.updateDataModel,
            value: {
              ...msg.updateDataModel.value,
              title: userMsg,
            },
          },
        };
      }

      raw.write("data: " + JSON.stringify(msg) + "\n\n");
      count++;
    } else {
      clearInterval(interval);
    }
  }, 500);

  // Store connection for later use
  const connectionId = String(++connectionCounter);
  activeConnections.set(connectionId, raw);
  console.log(
    `Connection ${connectionId} stored. Active: ${activeConnections.size}`,
  );

  // Clean up when client disconnects
  request.raw.on("close", () => {
    clearInterval(interval);
    activeConnections.delete(connectionId);
    console.log(
      `Connection ${connectionId} closed. Active: ${activeConnections.size}`,
    );
  });
});

fastify.post("/api/a2ui-action", async (request, reply) => {
  const clientMessage = request.body;
  console.log(
    "Client action received:",
    JSON.stringify(clientMessage, null, 2),
  );

  // Example: send a response back to all active SSE connections
  const responseMessage = {
    version: "v0.9",
    updateDataModel: {
      surfaceId: "main-chat",
      path: "/",
      value: {
        title: "Action received!",
        body: `Server got action: ${clientMessage.action?.name || "unknown"}`,
      },
    },
  };

  for (const [id, raw] of activeConnections) {
    raw.write("data: " + JSON.stringify(responseMessage) + "\n\n");
  }

  reply.send({ success: true });
});

const basicCatalogId = "https://a2ui.org/specification/v0_9/basic_catalog.json";

const sampleAgentMessages = [
  {
    version: "v0.9",
    createSurface: { surfaceId: "main-chat", catalogId: basicCatalogId },
  },
  {
    version: "v0.9",
    updateComponents: {
      surfaceId: "main-chat",
      components: [
        {
          id: "root",
          component: "Column",
          children: ["greeting", "description"],
        },
        { id: "greeting", component: "Text", text: { path: "/title" } },
        { id: "description", component: "Text", text: { path: "/body" } },
      ],
    },
  },
  {
    version: "v0.9",
    updateDataModel: {
      surfaceId: "main-chat",
      path: "/",
      value: {
        title: "Hello from A2UI!",
        body: "Replace these messages with real agent responses to build interactive UIs.",
      },
    },
  },
  {
    version: "v0.9",
    createSurface: { surfaceId: "main-button", catalogId: basicCatalogId },
  },
  {
    version: "v0.9",
    updateComponents: {
      surfaceId: "main-button",
      components: [
        {
          id: "root",
          component: "Button",
          child: "button-text",
          action: {
            event: {
              name: "buttonClicked",
              context: { msg: "client clicked" },
            },
          },
        },
        {
          id: "button-text",
          component: "Text",
          text: { path: "/title" },
        },
      ],
    },
  },
  {
    version: "v0.9",
    updateDataModel: {
      surfaceId: "main-button",
      path: "/",
      value: {
        title: "Send Action!",
      },
    },
  },
];

const start = async () => {
  try {
    await fastify.listen({ port: 3000 });
    console.log("Server listening on http://localhost:3000");
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
