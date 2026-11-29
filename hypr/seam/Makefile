CXX ?= g++
PACKAGES := hyprland pixman-1 libdrm
CXXFLAGS := -std=c++23 -O2 -fPIC -fno-gnu-unique -Wall -Wextra $(shell pkg-config --cflags $(PACKAGES)) $(CXXFLAGS)

aresta-seam.so: main.cpp
	$(CXX) -shared $(CXXFLAGS) $< -o $@

clean:
	rm -f aresta-seam.so

.PHONY: clean
