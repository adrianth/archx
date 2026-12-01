# Architecture Explorer

A web viewer that turns an architecture described in a YAML file into an interactive diagram, and exports it as a self-contained HTML page.

## Language

**Queue**, **Topic**, **Stream**:
Messaging component types. A queue is point-to-point and removes messages once consumed (e.g. SQS). A topic is publish/subscribe fan-out (e.g. SNS, Kafka topics). A stream is an ordered, replayable log (e.g. Kinesis). The product goes in `technology`.

**Container**:
A logical or visual grouping of components. Not a runtime, deployment or C4 container.
_Avoid_: Group, boundary, subsystem

**Component**:
An architectural building block such as a service, API, database, storage (e.g. object/file store), queue, topic or stream. Belongs to at most one container.
_Avoid_: Node, service, module

**Connection**:
A directed relationship from one component or container to another.
_Avoid_: Edge, link, dependency

**Connection type**:
How a connection communicates: `synchronous` (solid line), or `asynchronous`, `event` (broker-mediated publish/subscribe) or `batch` (scheduled or file transfer), all drawn dashed. Anything else, including the retired `publish-subscribe` and `database-access`, is flagged with a warning.

**Source**:
A reference to information that describes an entity, such as a Confluence page or repository.
_Avoid_: Doc link, reference

**Artifact**:
A technical document attached to an entity that the app may display, such as an OpenAPI spec or Mermaid diagram.
_Avoid_: Attachment, file

**Entity**:
Any container, component, connection, source or artifact, identified by a globally unique ID.

**Entity ID**:
A stable, human-friendly identifier used to reference an entity.

**Collapsed container**:
A container shown as a single node that hides its members. Connections to its members are shown on the container instead.

**Bundled connection**:
A single drawn line standing in for several connections that join the same pair of visible nodes after collapsing.

**View**:
The current layout algorithm and collapse state. Kept apart from the architecture data.

**Export**:
A single standalone HTML file with the architecture and the current view baked in, readable offline in any browser.
_Avoid_: Snapshot, bundle
