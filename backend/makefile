# Compiler and flags
CC = gcc
CFLAGS = -Wall -Wextra -pthread

# Target executable name
SERVER_TARGET = server
CLIENT_TARGET = client

# Source files
SERVER_SRC = src/server.c
CLIENT_SRC = src/client.c

# Default rule
all: $(SERVER_TARGET) $(CLIENT_TARGET)

# Rule to build the server
$(SERVER_TARGET): $(SERVER_SRC)
	$(CC) $(CFLAGS) -o $(SERVER_TARGET) $(SERVER_SRC)

# Rule to build the test client
$(CLIENT_TARGET): $(CLIENT_SRC)
	$(CC) $(CFLAGS) -o $(CLIENT_TARGET) $(CLIENT_SRC)

# Rule to run the server
run:
	./$(SERVER_TARGET)

# Rule to clean up compiled files
clean:
	rm -f $(SERVER_TARGET) $(CLIENT_TARGET)