CXX ?= g++
PACKAGES := hyprland pixman-1 libdrm
CXXFLAGS := -std=c++23 -O2 -fPIC -fno-gnu-unique -Wall -Wextra $(shell pkg-config --cflags $(PACKAGES)) $(CXXFLAGS)

aresta-windows.so: main.cpp
	$(CXX) -shared $(CXXFLAGS) $< -o $@

all: aresta-windows.so

clean:
	rm -f aresta-windows.so

.PHONY: all clean
