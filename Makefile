.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara773 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara773 demo

grafico:
	./bin/ara773 grafico > assets/grafico.svg

serve:
	./bin/ara773 serve

assets:
	python3 tools/make_assets.py

check: test
	./bin/ara773 grafico > /tmp/ara773-grafico-check.svg
	diff assets/grafico.svg /tmp/ara773-grafico-check.svg
	./bin/ara773 demo > /dev/null
	./bin/ara773 analisar exemplo/Dockerfile > /dev/null

clean:
	rm -rf node_modules dist
