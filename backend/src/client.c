#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <arpa/inet.h>
#include <sys/socket.h>

#define SERVER_IP "127.0.0.1" // localhost
#define PORT 8080
#define BUFFER_SIZE 2048 // Increased buffer size for safety

void error_handling(char *message);

int main(void) { // Changed to void to fix unused parameter warnings
    int sock;
    struct sockaddr_in serv_addr;
    char buffer[BUFFER_SIZE];
    int str_len;

    // --- Create Socket ---
    sock = socket(PF_INET, SOCK_STREAM, 0);
    if (sock == -1) {
        error_handling("socket() error");
    }

    // --- Server Address Setup ---
    memset(&serv_addr, 0, sizeof(serv_addr));
    serv_addr.sin_family = AF_INET;
    serv_addr.sin_addr.s_addr = inet_addr(SERVER_IP);
    serv_addr.sin_port = htons(PORT);

    // --- Connect to Server ---
    if (connect(sock, (struct sockaddr*)&serv_addr, sizeof(serv_addr)) == -1) {
        error_handling("connect() error");
    } else {
        puts("Connected to server...");
    }

    // --- Simplified Main Communication Loop ---
    while ((str_len = read(sock, buffer, BUFFER_SIZE - 1)) > 0) {
        buffer[str_len] = 0; // Null-terminate the received string
        printf("%s", buffer); // Print whatever the server sent

        // If the server's message contains the prompt for an answer...
        if (strstr(buffer, "Your Answer") != NULL) {
            printf("\nEnter your choice: ");
            // Get user input and send it to the server
            if (fgets(buffer, BUFFER_SIZE, stdin) != NULL) {
                write(sock, buffer, strlen(buffer));
            } else {
                break; // End of input
            }
        }
        // If the server sent the final score, we are done
        if (strstr(buffer, "final score") != NULL) {
            break;
        }
    }

    // --- Close Socket ---
    puts("Connection closed.");
    close(sock);
    return 0;
}

void error_handling(char *message) {
    fputs(message, stderr);
    fputc('\n', stderr);
    exit(1);
}