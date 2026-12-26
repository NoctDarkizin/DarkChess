# DarkChess

**DarkChess** é uma engine de xadrez modular focada em **força competitiva**, **código legível** e **acessibilidade** — projetada para rodar tanto no navegador (**HTML/JavaScript**) quanto em **Python puro**, sem depender de C++, Rust ou instalações pesadas.

Além de jogar e analisar posições, o projeto conta com um **sistema próprio de classificação de lances** em português para explicar a qualidade de cada jogada durante a revisão de uma partida.

---

## Classificação de Lances

| Símbolo | Categoria | Descrição |
| :---: | :--- | :--- |
| `!!` | **Brilhante** | Lance excepcional, geralmente com uma ideia difícil de encontrar ou sacrifício forte. |
| `!` | **Excelente** | Lance muito forte. |
| `★` | **Melhor lance** | O lance mais forte segundo o motor. |
| `◎` | **Ótimo** | Lance muito bom, com pouca ou nenhuma perda de vantagem. |
| `✓` | **Bom** | Lance sólido e correto. |
| `📖` | **Livro** | Lance que faz parte da teoria conhecida de uma abertura. |
| `?!` | **Imprecisão** | Pequeno erro que piora sua posição. |
| `?` | **Erro** | Erro significativo. |
| `??` | **Erro grave** | Erro muito sério que pode mudar completamente a partida. |
| `✕` | **Perdedor** | Lance que deixa escapar uma posição favorável ou uma vitória. |

---

## Arquitetura

O código é dividido por responsabilidade em pastas espelhadas entre as versões Web e Python:

```text
core/       → Regras do xadrez, tabuleiro, FEN, PGN e notação SAN
engine/     → Hash Zobrist, Tabela de Transposição, avaliação e busca
analysis/   → Classificador automático de lances e cálculo de precisão
data/       → Livro de aberturas e limiares calibráveis
ui/         → Interface web (tabuleiro, gráfico, som e controlador)
