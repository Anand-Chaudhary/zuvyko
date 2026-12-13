
.PHONY: backend frontend-web expo

DOCKER := "C:/Program Files/Docker/Docker/resources/bin/docker.exe"

backend:
	$(DOCKER) compose up -d
	cd backend && npm run dev

frontend-web:
	cd frontend && npm run dev

expo:
	cd mobile-app && npm run start
