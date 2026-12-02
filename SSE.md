Client connects, so onInsert registers the listener.
Insert A happens, so emitInsert runs and the listener writes it to the stream.
Insert B happens, and the listener is still there, so it writes that one too.
Client disconnects, so onAbort calls unsubscribe() and the listener is removed.

<!-- What happen behind -->
Here’s the sequence with that change:

A new record is inserted, and the service calls emitInsert.
emitInsert tells the bus that an event happened for that table.
The bus calls every listener registered for that table.
Each listener is an open client’s handler, and it calls writeSSE on that client’s stream.
Each open client receives the event.



Registration happens per client, when it connects. onInsert runs inside the SSE route, so each open connection adds its own listener. There’s no single global listener set up at startup.
The bus doesn’t catch and then forward. emitInsert dispatches the event to the bus, and the bus calls every listener registered for that name.
SSE doesn’t broadcast to everyone. Each listener writes only to its own client’s stream. Many clients receive the event because many listeners exist, one per connection.

The corrected flow:

Name: define the topic string once, such as TOPICS.salesTransactions.
Subscribe: when a client opens the stream, onInsert registers a listener under that name.
Insert: the service saves the row and calls emitInsert with the same name.
Dispatch: the bus calls every listener registered under that name, passing the row.
Write: each listener calls writeSSE on its own client’s open connection.
Cleanup: when a client disconnects, onAbort removes its listener.