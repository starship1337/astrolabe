# Security

Report vulnerabilities privately: use GitHub private vulnerability reporting on the repository (enabled when the
repository is public), or contact the maintainer directly. Please include a reproduction. We aim to answer within 7
days.

Most relevant classes for this project:

- answer-key data reaching a view, a grading response or the player bundle;
- HTML or URL sanitisation bypasses in the engine;
- grading-protocol flaws (checks under a test policy, double submits, oversized bodies).
