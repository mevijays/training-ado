"""Load test for the Node sample API. Runs locally and in Azure Load Testing."""
import os

from locust import HttpUser, between, task


class ApiUser(HttpUser):
    host = os.environ.get("TARGET_URL", "http://localhost:8080")
    wait_time = between(0.5, 1.5)

    @task(3)
    def home(self):
        self.client.get("/", name="Home")

    @task(1)
    def price(self):
        self.client.get("/price?price=100&percent=10", name="Price")
