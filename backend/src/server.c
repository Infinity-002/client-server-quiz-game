#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/socket.h>
#include <arpa/inet.h>
#include <sys/wait.h>
#include <signal.h>

#define PORT 8080
#define MAX_CLIENTS 5
#define BUFFER_SIZE 1024
#define CSV_FILE "questions.csv"

// Structure for a Quiz Question
typedef struct {
    char question[512];
    char options[4][128];
    int correct_option;
} QuizQuestion;

// --- NEW HELPER: Safely parses one field from a CSV line ---
// It handles quotes and updates the line pointer.
char* parse_csv_field(char** line_ptr) {
    char* token_start = *line_ptr;
    char* token_end = NULL;
    char* result = NULL;

    if (token_start == NULL || *token_start == '\0') return NULL;

    if (*token_start == '"') { // Field is quoted
        token_start++; // Skip the opening quote
        token_end = strchr(token_start, '"');
        if (token_end == NULL) return NULL; // Malformed CSV
        *line_ptr = token_end + 2; // Move past the closing quote and comma
    } else { // Field is not quoted
        token_end = strchr(token_start, ',');
        if (token_end == NULL) { // Last field on the line
             token_end = strchr(token_start, '\n');
             if(token_end == NULL) token_end = token_start + strlen(token_start);
             *line_ptr = NULL;
        } else {
            *line_ptr = token_end + 1;
        }
    }
    
    *token_end = '\0'; // Null-terminate the field
    result = token_start;
    return result;
}

// --- MODIFIED: Now uses the new robust parser ---
int load_questions(const char* filename, QuizQuestion** questions_out) {
    FILE* file = fopen(filename, "r");
    if (!file) {
        perror("Could not open questions file");
        return -1;
    }

    QuizQuestion* questions = NULL;
    int count = 0;
    char line[1024];

    while (fgets(line, sizeof(line), file)) {
        questions = realloc(questions, (count + 1) * sizeof(QuizQuestion));
        
        char* line_ptr = line;
        char* token;

        // Parse Question
        token = parse_csv_field(&line_ptr);
        strncpy(questions[count].question, token, 511);

        // Parse 4 Options
        for (int i = 0; i < 4; i++) {
            token = parse_csv_field(&line_ptr);
            strncpy(questions[count].options[i], token, 127);
        }

        // Parse Correct Answer Index
        token = parse_csv_field(&line_ptr);
        questions[count].correct_option = atoi(token);
        
        count++;
    }

    fclose(file);
    *questions_out = questions;
    return count;
}


// --- MODIFIED: Cleaned up snprintf formatting ---
void handle_client(int client_socket, int client_id, const QuizQuestion* questions, int num_questions) {
    char buffer[BUFFER_SIZE];
    int score = 0;

    printf("Client %d connected.\n", client_id);
    snprintf(buffer, BUFFER_SIZE, "Welcome to the Quiz Game! You are Client %d\n", client_id);
    write(client_socket, buffer, strlen(buffer));

    for (int i = 0; i < num_questions; i++) {
        snprintf(buffer, BUFFER_SIZE, "\nQ%d: %s\n  A. %s\n  B. %s\n  C. %s\n  D. %s\nYour Answer (A/B/C/D): ",
                 i + 1, questions[i].question, questions[i].options[0],
                 questions[i].options[1], questions[i].options[2], questions[i].options[3]);
        write(client_socket, buffer, strlen(buffer));

        memset(buffer, 0, BUFFER_SIZE);
        int bytes_read = read(client_socket, buffer, BUFFER_SIZE - 1);
        if (bytes_read <= 0) {
            printf("Client %d disconnected unexpectedly.\n", client_id);
            close(client_socket);
            return;
        }

        char client_answer = buffer[0];
        int answer_index = -1;
        if (client_answer >= 'A' && client_answer <= 'D') answer_index = client_answer - 'A';
        else if (client_answer >= 'a' && client_answer <= 'd') answer_index = client_answer - 'a';

        if (answer_index == questions[i].correct_option) {
            score++;
            write(client_socket, "Correct!\n", 9);
        } else {
            write(client_socket, "Wrong!\n", 7);
        }
    }

    snprintf(buffer, BUFFER_SIZE, "\nQuiz Over! Your final score is: %d/%d\n", score, num_questions);
    write(client_socket, buffer, strlen(buffer));

    printf("Client %d finished. Score: %d/%d\n", client_id, score, num_questions);
    close(client_socket);
}

void sigchld_handler(int s) {
    (void)s;
    while(waitpid(-1, NULL, WNOHANG) > 0);
}

int main() {
    QuizQuestion* questions = NULL;
    int num_questions = load_questions(CSV_FILE, &questions);

    if (num_questions <= 0) {
        fprintf(stderr, "Failed to load questions, or no questions found. Exiting.\n");
        return 1;
    }
    printf("Loaded %d questions from %s.\n", num_questions, CSV_FILE);

    int server_fd, new_socket;
    struct sockaddr_in address;
    int opt = 1;
    socklen_t addrlen = sizeof(address);
    struct sigaction sa;

    if ((server_fd = socket(AF_INET, SOCK_STREAM, 0)) == 0) {
        perror("socket failed"); exit(EXIT_FAILURE);
    }
    if (setsockopt(server_fd, SOL_SOCKET, SO_REUSEADDR, &opt, sizeof(opt))) {
        perror("setsockopt"); exit(EXIT_FAILURE);
    }
    address.sin_family = AF_INET;
    address.sin_addr.s_addr = INADDR_ANY;
    address.sin_port = htons(PORT);
    if (bind(server_fd, (struct sockaddr *)&address, sizeof(address)) < 0) {
        perror("bind failed"); exit(EXIT_FAILURE);
    }
    if (listen(server_fd, MAX_CLIENTS) < 0) {
        perror("listen"); exit(EXIT_FAILURE);
    }

    sa.sa_handler = sigchld_handler;
    sigemptyset(&sa.sa_mask);
    sa.sa_flags = SA_RESTART;
    if (sigaction(SIGCHLD, &sa, NULL) == -1) {
        perror("sigaction"); exit(1);
    }

    printf("Server started. Waiting for connections on port %d...\n", PORT);

    int client_count = 0;
    while (1) {
        if ((new_socket = accept(server_fd, (struct sockaddr *)&address, &addrlen)) < 0) {
            perror("accept"); continue;
        }
        
        client_count++;
        if (fork() == 0) {
            close(server_fd);
            handle_client(new_socket, client_count, questions, num_questions);
            exit(0);
        } else {
            close(new_socket);
        }
    }

    free(questions);
    return 0;
}