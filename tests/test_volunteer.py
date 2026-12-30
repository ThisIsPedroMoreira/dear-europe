"""Offline contract checks. The patched transports cannot upload evidence."""

import io
import json
import unittest
from contextlib import redirect_stdout, redirect_stderr
from types import SimpleNamespace
from unittest.mock import patch

from client import volunteer as v

PID = "101349138"
REV = "320a06eed6fc"
ASSIGNMENT = {
    "kind": "grant", "country": "EE", "id": f"grant-{PID}-v{REV}",
    "revision": REV, "source": v.BASE + PID,
}
VALUES = {"first": 400000000, "second": None, "answer": None}


def page(cost="No data", contribution="€ 4 000 000,00"):
    return (f"<div>Grant agreement ID: <b>{PID}</b></div>"
            f"<div>Total cost {cost}</div>"
            f"<div>EU contribution {contribution}</div>")


def options(**kwargs):
    return SimpleNamespace(**{
        "local_port": None, "country": "EE", "id": None, "model": None,
        "send": False, "latest": True, "validate": True, **kwargs,
    })


class VolunteerTests(unittest.TestCase):
    def test_fractional_euros_and_absent_cost(self):
        for cost in ("No data", "€ 0,00"):
            self.assertEqual(v.parse(page(cost), PID)[0], VALUES)
        checked, _ = v.parse(page("€ 4&nbsp;123 456,07", "€ 4 000 000,96"), PID)
        self.assertEqual(checked, {"first": 400000096, "second": 412345607, "answer": 12345511})

    def test_reject_changed_source_or_ambiguous_units(self):
        for wrong in ("No data", "4 000,00", "€ 100,000", "$ 123,00", "€ 1 000.00", "€ 99999999999999,00"):
            with self.assertRaises(ValueError):
                v.parse(page(contribution=wrong), PID)
        with self.assertRaises(ValueError):
            v.parse(page(), PID[:-1])

    @patch.object(v.http, "post")
    def test_model_must_agree_in_integer_cents(self, post):
        with self.assertRaises(ValueError):
            v.confirm("model:cloud", "sample", VALUES)
        post.assert_not_called()
        for bad in ({**VALUES, "first": 400000000.0}, {**VALUES, "answer": 0}, []):
            post.return_value.json.return_value = {"message": {"content": json.dumps(bad)}}
            with self.assertRaises(ValueError):
                v.confirm("local-model", "sample", VALUES)
        post.return_value.json.return_value = {"message": {"content": json.dumps(VALUES)}}
        v.confirm("local-model", "sample", VALUES)
        self.assertEqual(post.call_args.args[0], v.LOCAL)
        self.assertIs(post.call_args.kwargs["allow_redirects"], False)

    @patch.object(v, "get", return_value=page())
    @patch.object(v, "AssistantConnection")
    def test_rolling_id_preserved_through_read_only_validation(self, connection, fetch):
        tool = connection.return_value.tool
        tool.side_effect = [ASSIGNMENT, {"status": "matches-snapshot"}]
        with redirect_stdout(io.StringIO()) as out, redirect_stderr(io.StringIO()):
            v.run(options())
        fetch.assert_called_once_with(ASSIGNMENT["source"])
        first, second = tool.call_args_list
        self.assertEqual(first.args, ("get_mission", {"kind": "grant", "latest": True, "country": "EE"}))
        self.assertEqual(second.args[0], "validate_investigation")
        self.assertEqual(second.args[1]["mission"], ASSIGNMENT["id"])
        self.assertEqual(second.args[1]["revision"], REV)
        self.assertEqual(json.loads(out.getvalue()), second.args[1])

    @patch.object(v, "get")
    @patch.object(v, "AssistantConnection")
    def test_wrong_version_or_source_stops_before_fetch(self, connection, fetch):
        for change in ({"source": "https://example.org/"}, {"country": "AT"}, {"revision": "0"*12}):
            connection.return_value.tool.return_value = {**ASSIGNMENT, **change}
            with self.assertRaises(ValueError):
                v.run(options())
        connection.return_value.tool.return_value = ASSIGNMENT
        with self.assertRaises(ValueError):
            v.run(options(latest=False))
        fetch.assert_not_called()

    @patch.object(v, "confirm")
    @patch.object(v, "get", return_value=page())
    @patch.object(v, "AssistantConnection")
    def test_no_blind_retries_or_unconfirmed_submission(self, connection, fetch, confirm):
        with self.assertRaises(ValueError):
            v.run(options(send=True))
        connection.assert_not_called()
        tool = connection.return_value.tool
        for validation, expected in [("differs-from-snapshot", 2), ("matches-snapshot", 3)]:
            tool.reset_mock()
            tool.side_effect = [ASSIGNMENT, {"status": validation}, {"state": "unknown"}]
            with redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()), self.assertRaises(ValueError):
                v.run(options(model="local-model", send=True))
            self.assertEqual(tool.call_count, expected)
            if expected == 3:
                self.assertEqual(tool.call_args.args[0], "submit_investigation")
                self.assertEqual(tool.call_args.args[1]["consent"], "review")
        self.assertEqual(confirm.call_count, 2)
