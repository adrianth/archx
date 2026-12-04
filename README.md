# ArchX: architecture diagrams that stay true and tell the whole story

**Describe your architecture once, in a plain text file. Explore it as a living, clickable map.**

![All components view](docs/images/all-components.png)

## The problem with architecture diagrams (you might relate)

- **They're laborious.** Dragging boxes and arrows around a canvas takes hours, and nobody wants to do it twice.
- **They go stale fast.** The moment the system changes, the picture is wrong, and nobody remembers to fix it.
- **They can't hold the detail.** A box labelled "Order Service" doesn't tell you who owns it, all the things it talks to, how, why, what happens when it fails, or where the code lives. That knowledge ends up scattered across wikis, tickets and people's heads.
- **They show everything or nothing.** One giant diagram is unreadable; ten small ones drift apart.

## The idea

ArchX flips the model: the architecture is data, and the diagram is just a view of it.

You describe your system in a simple YAML file: components, how they're grouped, and how they connect. ArchX turns it into an interactive diagram you can explore, search and share.

- **Text, not pixels.** Lives in your repo, gets reviewed in pull requests, and diffs like code. Updating the architecture is a one-line change, not a redraw.
- **Detail lives behind every box and arrow.** Click any component, container or connection to see its description, technology, owner, repository, protocol, sync or async behavior, error handling and sources. Attach OpenAPI specs, AsyncAPI, Mermaid diagrams and other documents right to the thing they describe.
- **Trustworthy by design.** Mark each element as `verified` (seen in code), `documented`, `inferred` or `unknown`, so readers know what's solid and what's a best guess. Every element can point to the sources it came from.

## What it looks like

A tiny but complete example. Copy it and paste it into the [ArchX viewer](https://adrianth.github.io/archx/) to see it in action.

```yaml
schemaVersion: "1.0"

document:
  id: shop-platform
  name: Shop Platform
  description: Online shop where customers place orders and get notified.
  lastReviewed: "2026-12-04"

# logical groupings of components
containers:
  - id: ordering
    name: Ordering
    description: Everything involved in accepting and processing orders.

# services, databases, queues, topics, etc.
components:
  - id: web-app
    name: Web App
    type: ui
    description: Storefront where customers browse and check out.
    technology: [React]
    owner: Storefront Team
    sources: [shop-repo] # where the knowledge came from

  - id: order-service
    name: Order Service
    aliases: [OMS, Order Manager]  # other names people search for
    type: service
    container: ordering # belongs to the "Ordering" box
    description: >
        Validates and stores orders, then announces them to
        the rest of the system. Idempotent on order ID.
    technology: [Java, Spring Boot]
    owner: Ordering Team
    repoUrl: [https://github.com/example/order-service]
    sources: [shop-repo]
    artifacts: [order-api-spec] # attach a technical document

  - id: orders-db
    name: Orders DB
    type: database
    container: ordering
    description: System of record for orders.
    technology: [PostgreSQL]
    confidence: documented # stated in a doc, not checked in code

  - id: order-events
    name: Order Events
    type: topic
    container: ordering
    description: Emits an event whenever an order is placed.
    technology: [Kafka]
    confidence: inferred # deduced from indirect evidence

  - id: notifier
    name: Notification Service
    type: serverless
    description: Emails customers when their order is confirmed.
    technology: [AWS Lambda]
    confidence: documented

# directed arrows (from -> to) between components or containers
connections:
  - id: web-to-orders
    name: Place order
    from: web-app
    to: order-service
    interaction: sync
    style: request-response
    protocol: REST
    description: >
        Checkout submits the cart. Returns 409 on duplicate
        order IDs; the client retries with the same ID.
    confidence: verified

  - id: orders-to-db
    name: Save order
    from: order-service
    to: orders-db
    interaction: sync
    style: request-response
    protocol: SQL
    description: Persists the order in a single transaction.

  - id: orders-to-events
    name: Publish OrderPlaced
    from: order-service
    to: order-events
    interaction: async
    style: event
    protocol: Kafka
    description: >
        Published after the transaction commits. Failed publishes
        are retried with backoff.

  - id: events-to-notifier
    name: Notify customer
    from: order-events
    to: notifier
    interaction: async
    style: event
    protocol: Kafka
    description: >
        The notifier consumes OrderPlaced and sends a
        confirmation email.

# ordered walks through connections, explained at each step
flows:
  - id: place-order-flow
    name: Customer places an order
    description: From checkout click to confirmation email.
    confidence: documented
    steps:
      - connection: web-to-orders
        name: Customer checks out
        description: The web app submits the cart to the Order Service.
      - connection: orders-to-db
        name: Order is stored
      - connection: orders-to-events
        name: Order announced
      - connection: events-to-notifier
        name: Confirmation email sent

# where the knowledge actually came from
sources:
  - id: shop-repo
    type: github
    title: Shop monorepo
    uri: https://github.com/example/shop

# snippets attached to components, connections or flows
artifacts:
  - id: order-api-spec
    type: openapi
    format: yaml
    title: Order API
    content: |
      openapi: 3.0.0
      info: { title: Order API, version: "1.0" }
      paths: {}
```

## Flows help visualize a request traveling through the system

Define a **flow** as an ordered walk through your connections, and ArchX lights up the path step by step, with a plain-language explanation of what happens at each hop.

![Flow view](docs/images/flow-view.png)

## Let an LLM do the heavy lifting

The format is simple and explicit, so AI is great at it. Give an LLM your code, docs and design notes along with the prompt in [docs/prompts/archx-prompt-template.md](docs/prompts/archx-prompt-template.md), and it drafts the YAML for you. Review, tweak, load, done. Re-run it when things change and the diagram catches up. Have an AI agent merge multiple YAML files generated from different sources to produce a complete architecture description.

## Share it anywhere, easily

**Export HTML** saves your architecture and current view as a single `.html` file. No server, no network requests, no install. Attach it to an email or a ticket, or drop it in a wiki, and anyone can open it offline in any browser.