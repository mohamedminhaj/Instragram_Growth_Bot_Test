from datetime import datetime, timedelta, timezone


def test_requires_auth(client):
    assert client.get("/api/dashboard").status_code == 401
    assert client.post("/api/auth/login", json={"username": "admin", "password": "nope"}).status_code == 401


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_manual_account_and_followers(auth_client):
    r = auth_client.post("/api/accounts", json={"username": "@my.page", "account_type": "personal"})
    assert r.status_code == 201
    acc = r.json()
    assert acc["username"] == "my.page" and acc["connection_mode"] == "manual"

    now = datetime.now(timezone.utc)
    for i, n in enumerate([1200, 1225, 1250]):
        ts = (now - timedelta(days=10 - i * 5)).isoformat()
        assert auth_client.post("/api/followers/manual",
                                json={"account_id": acc["id"], "follower_count": n, "recorded_at": ts}).status_code == 201
    hist = auth_client.get(f"/api/followers/history?account_id={acc['id']}").json()
    assert [h["follower_count"] for h in hist] == [1200, 1225, 1250]


def test_validation_errors(auth_client):
    assert auth_client.post("/api/accounts", json={"username": "bad name!"}).status_code == 422
    assert auth_client.post("/api/simulation/start",
                            json={"starting_count": -5, "target_count": 10}).status_code == 422
    assert auth_client.post("/api/simulation/start", json={"starting_count": 0, "target_count": 10,
                                                           "growth_curve": "exponential"}).status_code == 422


def test_simulation_lifecycle(auth_client):
    r = auth_client.post("/api/simulation/start", json={"starting_count": 1000, "target_count": 1100,
                                                        "total_steps": 10, "instant": True, "seed": 5})
    assert r.status_code == 201
    run = r.json()
    assert run["status"] == "completed" and run["current_count"] == 1100

    detail = auth_client.get(f"/api/simulation/{run['id']}").json()
    assert len(detail["metrics"]) == 11 and detail["metrics"][0]["follower_count"] == 1000

    live = auth_client.post("/api/simulation/start", json={"starting_count": 500, "target_count": 600,
                                                           "total_steps": 5}).json()
    assert live["status"] == "running"
    stepped = auth_client.post(f"/api/simulation/{live['id']}/step?steps=2").json()
    assert stepped["steps_done"] == 2
    stopped = auth_client.post("/api/simulation/stop", json={"run_id": live["id"]}).json()
    assert stopped["status"] == "stopped"
    assert auth_client.post(f"/api/simulation/{live['id']}/step").status_code == 400
    assert len(auth_client.get("/api/simulation/history").json()) == 2


def test_dashboard_keeps_real_and_simulated_separate(auth_client):
    acc = auth_client.post("/api/accounts", json={"username": "real_acc"}).json()
    auth_client.post("/api/followers/manual", json={"account_id": acc["id"], "follower_count": 1250})
    auth_client.post("/api/simulation/start", json={"starting_count": 1000, "target_count": 1500,
                                                    "total_steps": 5, "instant": True})
    d = auth_client.get("/api/dashboard").json()
    assert d["real"]["followers"] == 1250
    assert d["simulation"]["latest_run"]["followers"] == 1500
    # simulated runs must never write to real follower history
    hist = auth_client.get(f"/api/followers/history?account_id={acc['id']}").json()
    assert [h["follower_count"] for h in hist] == [1250]


def test_content_analytics_and_recommendations(auth_client):
    acc = auth_client.post("/api/accounts", json={"username": "creator1", "account_type": "creator"}).json()
    auth_client.post("/api/followers/manual", json={"account_id": acc["id"], "follower_count": 2000})
    base = datetime(2026, 11, 2, 18, tzinfo=timezone.utc)  # a Monday
    posts = [("REEL", 300, 40, "#travel #sunset"), ("IMAGE", 80, 5, "#travel"), ("REEL", 260, 30, "#sunset #beach"),
             ("IMAGE", 60, 3, "#food"), ("CAROUSEL_ALBUM", 150, 20, "#travel #food"), ("REEL", 320, 50, "#sunset")]
    for i, (t, likes, comments, cap) in enumerate(posts):
        r = auth_client.post("/api/followers/content", json={
            "account_id": acc["id"], "post_id": f"p{i}", "media_type": t, "likes": likes, "comments": comments,
            "caption": f"post {i} {cap}", "posted_at": (base + timedelta(days=i)).isoformat()})
        assert r.status_code == 201

    a = auth_client.get(f"/api/analytics?account_id={acc['id']}").json()
    assert a["summary"]["post_count"] == 6
    assert a["summary"]["by_media_type"][0]["media_type"] == "REEL"
    assert a["hashtags"][0]["hashtag"] == "#sunset"

    rec = auth_client.get(f"/api/growth/recommendations?account_id={acc['id']}").json()
    assert rec["ready"] is True
    cats = {i["category"] for i in rec["items"]}
    assert {"format", "timing", "hashtags", "engagement"} <= cats


def test_tasks_run_and_log(auth_client):
    run = auth_client.post("/api/simulation/start", json={"starting_count": 100, "target_count": 200,
                                                          "total_steps": 4}).json()
    t = auth_client.post("/api/tasks", json={"task_type": "run_simulation_step",
                                             "payload": {"run_id": run["id"], "steps": 4}}).json()
    done = auth_client.post(f"/api/tasks/{t['id']}/run").json()
    assert done["status"] == "done"
    assert auth_client.get(f"/api/simulation/{run['id']}").json()["current_count"] == 200

    bad = auth_client.post("/api/tasks", json={"task_type": "sync_account", "payload": {"account_id": 999}}).json()
    assert auth_client.post(f"/api/tasks/{bad['id']}/run").json()["status"] == "failed"

    logs = auth_client.get("/api/logs").json()
    assert any("[SIMULATED]" in l["message"] for l in logs)
    assert any(l["level"] == "error" for l in logs)


def test_repeating_task_reschedules(auth_client):
    t = auth_client.post("/api/tasks", json={"task_type": "publish_reminder", "repeat_minutes": 60,
                                             "payload": {"message": "Post a reel"}}).json()
    r = auth_client.post(f"/api/tasks/{t['id']}/run").json()
    assert r["status"] == "pending" and r["last_run_at"] is not None


def test_change_password(auth_client):
    assert auth_client.post("/api/auth/change-password", json={"current_password": "wrong",
                                                               "new_password": "newpassword1"}).status_code == 400
    assert auth_client.post("/api/auth/change-password", json={"current_password": "test-password",
                                                               "new_password": "newpassword1"}).status_code == 200
