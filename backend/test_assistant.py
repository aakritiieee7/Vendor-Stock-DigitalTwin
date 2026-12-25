import json
import os
import unittest
from unittest.mock import patch
import httpx
from fastapi.testclient import TestClient
from .main import app, owner
from .assistant import calls


class TestAssistant(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ, ASSISTANT_PROVIDER="openai",OPENAI_API_KEY="test-key",ASSISTANT_LOCAL_DEMO="0")
        env.start()
        self.addCleanup(env.stop)
        self.client = TestClient(app)
        calls.clear()
        self.addCleanup(calls.clear)
        self.scenario=dict(sku="Cola",depot="Dwarka",lift=0,delay=0,budget=None,moves=True)
        self.body=dict(question="मांग बढ़े तो?",scenario=self.scenario,history=[],language="hi",
                       catalog=[["Dwarka","Cola"]],facts={"stock":10})
        self.addCleanup(app.dependency_overrides.clear)

    def post(self):
        return self.client.post("/api/assistant/chat",json=self.body)

    @patch("backend.assistant.httpx.post")
    def test_permissions_and_quota(self,send):
        self.assertEqual(self.post().status_code,401)
        send.assert_not_called()
        app.dependency_overrides[owner]=lambda:"test"
        send.return_value=httpx.Response(429,json={"error":{"code":"credit_balance_exhausted"}})
        response=self.post()
        self.assertEqual(response.status_code,429)
        self.assertIn("credits",response.json()["detail"])
        self.assertNotIn("test-key",response.text)

    @patch("backend.assistant.httpx.post")
    def test_model_contract(self,send):
        app.dependency_overrides[owner]=lambda:"test"
        def generate(scenario):
            msg=dict(answer="मांग बढ़ी है।",scenario=scenario,followups=["कितना खर्च होगा?"])
            send.return_value=httpx.Response(200,request=httpx.Request("POST","https://example.org"),
                json=dict(status="completed",output=[dict(type="message",content=[
                    dict(type="output_text",text=json.dumps(msg))])]))
            return self.post()
        self.assertEqual(generate(dict(self.scenario,lift=20)).json()["scenario"]["lift"],20)
        self.assertFalse(send.call_args.kwargs["json"]["store"])
        self.assertEqual(generate(dict(self.scenario,depot="Unknown")).status_code,422)
        self.assertEqual(generate(dict(self.scenario,delay=16)).status_code,422)
        self.body["previous"]={"stock":10}
        self.assertEqual(generate(self.scenario).status_code,502)
        self.assertEqual(generate(None).json()["answer"],"मांग बढ़ी है।")

    @patch.dict(os.environ,ASSISTANT_PROVIDER="gemini",GEMINI_API_KEY="demo-test")
    @patch("backend.assistant.httpx.post")
    def test_gemini(self,send):
        app.dependency_overrides[owner]=lambda:"test"
        reply=dict(answer="कमी 60 यूनिट है।",followups=["खर्च कितना है?"],scenario=None)
        send.return_value=httpx.Response(200,request=httpx.Request("POST","https://example.org"),
            json={"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":json.dumps(reply)}]}}]})
        self.assertEqual(self.post().json(),reply)
        self.assertIn("generativelanguage.googleapis.com",send.call_args.args[0])
        self.assertNotIn("demo-test",send.call_args.args[0])
        send.return_value=httpx.Response(429)
        self.assertEqual(self.post().status_code,429)
        self.assertEqual(send.call_count,2)
