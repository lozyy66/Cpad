#define _POSIX_C_SOURCE 200809L
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <signal.h>
#include <sys/wait.h>
#include <sys/stat.h>
#include <sys/resource.h>
#include <fcntl.h>
#include <errno.h>

static const char *cases[] = { /*INPUTS*/ };

static void limit(int resource, rlim_t value) {
    struct rlimit bounds = {value,value};
    if (setrlimit(resource,&bounds)) _exit(125);
}

__attribute__((constructor(101))) static void check_batch(void) {
    limit(RLIMIT_AS,128*1024*1024);
    for (size_t i=0; i<sizeof cases/sizeof cases[0]; i++) {
        char path[]="case-XXXXXX";
        if (!mkdtemp(path) || chdir(path)) _exit(125);
        FILE *input=fopen("input.txt","w");
        if (!input || fputs(cases[i],input)<0 || fclose(input)) _exit(125);
        pid_t pid=fork();
        if (pid<0) _exit(125);
        if (pid==0) {
            limit(RLIMIT_FSIZE,65536);
            limit(RLIMIT_CPU,1);
            limit(RLIMIT_CORE,0);
            limit(RLIMIT_NPROC,0);
            if (!freopen("/dev/null","r",stdin) || !freopen("/dev/null","w",stdout)
                || !freopen("/dev/null","w",stderr)) _exit(125);
            alarm(2);
            return;
        }
        int state;
        while (waitpid(pid,&state,0)<0) if(errno!=EINTR) _exit(125);
        int code=WIFEXITED(state)?WEXITSTATUS(state):-WTERMSIG(state);
        printf("@%zu %d ",i,code);
        int fd=open("output.txt",O_RDONLY|O_NONBLOCK|O_NOFOLLOW);
        struct stat info;
        if (fd<0 || fstat(fd,&info) || !S_ISREG(info.st_mode)) {
            putchar('-');
        } else {
            unsigned char buf[65537];
            ssize_t length=read(fd,buf,sizeof buf);
            int space=1, emitted=0;
            for(ssize_t j=0;j<length;j++){
                int c=buf[j];
                if(c==32 || (c>=9 && c<=13)){space=1;continue;}
                if(emitted>=240){putchar('!');break;}
                if(space && emitted)printf("20");
                printf("%02x",c);
                space=0;
                emitted++;
            }
        }
        if(fd>=0)close(fd);
        putchar('\n');
        fflush(stdout);
        unlink("input.txt");
        unlink("output.txt");
        if(chdir(".."))_exit(125);
        rmdir(path);
        if(code<0)break;
    }
    _exit(0);
}

