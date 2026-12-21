import test from "node:test";
import assert from "node:assert/strict";
import {chatTarget} from "../notifier/chat-delivery.js";
const thread={sellerUid:"seller"},demand={creatorUid:"buyer"};
test("delivery targets only the other participant",()=>{
 assert.deepEqual(chatTarget(thread,demand,{senderUid:"seller"},"seller"),{uid:"buyer",side:"buyer"});
 assert.deepEqual(chatTarget(thread,demand,{senderUid:"buyer"},"buyer"),{uid:"seller",side:"seller"});
 assert.equal(chatTarget(thread,demand,{senderUid:"seller"},"outsider"),null);
 assert.equal(chatTarget(thread,demand,{senderUid:"buyer"},"seller"),null);
 assert.equal(chatTarget(thread,{creatorUid:"seller"},{senderUid:"seller"},"seller"),null);
 assert.equal(chatTarget(thread,null,{senderUid:"seller"},"seller"),null);
});
