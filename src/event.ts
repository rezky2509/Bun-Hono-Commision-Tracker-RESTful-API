const bus = new EventTarget()
// Listening any event
// Please look at the SSE.md documentation

// Insert: a single row is saved, and emitInsert runs once for that row.
export function emitInsert<T>(table: string, row: T){
    // Trigger to send to event listener there is new row inserted
    console.log('Emitting to the dispatcher. ')

    // So the bus is the dispatcher in the middle, and the listeners are the parts that reach the clients. If three clients are connected, 
    // there are three listeners, and one insert produces three writes, one per stream.
    bus.dispatchEvent(new CustomEvent(table, {detail: row}))
    // bus is crucial because it's the one who bridges between listener and emit insert 

    // The bus is the connection point. emitInsert and the SSE handlers never reference each other directly. 
    // The emitter only knows the topic name, and each listener only knows the topic name it subscribed to. 
    // The bus matches them by that name.
    // That’s why the topic string has to match exactly. It’s the only thing linking the two sides.
}

// Return an unsubscribe function
// In events.ts, onInsert<T> is a generic function, and handler: (row: T) => void is a callback.
//  Whatever type you give T, the handler receives a row of that type.
export function onInsert<T>(table:string, handler: (row: T)=> void){
    console.log('Sending to the client to notify')

    // call listener with the raw event object. Handler receive as custom event. 
    const listener= (e: Event) => handler((e as CustomEvent<T>).detail)

    // Add the wrapper to the bus with the topic that was given from the emiiter "sales", now every
    // dispatch with that name will being called
    bus.addEventListener(table,listener)

    // Unregister the listener reference. stop listening to emit function event 
    // Which means, it should stop listening to any event from the emitter(service that connect to the 
    // database)
    // Calling that returned function removes this specific listener from the bus, 
    // so emitInsert for that table no longer calls your handler.
    // It doesn’t stop the emit function itself. emitInsert still runs and dispatches for any other listeners on the same table. 
    // It only affects the listener you removed.
    return ()=> bus.removeEventListener(table,listener)
}