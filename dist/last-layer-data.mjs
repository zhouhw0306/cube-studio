/*
Algorithm data adapted from https://github.com/andyjudson/cfop.
OLL 15, 16, and 42 were corrected against https://www.jperm.net/algs/oll.
MIT License

Copyright (c) 2026 Andy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:
The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

export const OLL_FORMULAS = [
  ["1","Dot Patterns","R U2 R2 F R F' U2 R' F R F'"],
  ["2","Dot Patterns","f U R U' R' S' U R U' R' F'"],
  ["3","Dot Patterns","R' F2 R2 U2 R' F R U2 R2 F2 R"],
  ["4","Dot Patterns","R' F2 R2 U2 R' F' R U2 R2 F2 R"],
  ["5","Block & Edge Setup","r' U2 R U R' U r"],
  ["6","Block & Edge Setup","r U2 R' U' R U' r'"],
  ["7","Lightning & Hooks","r U R' U R U2 r'"],
  ["8","Lightning & Hooks","R' F' r U' r' F2 R"],
  ["9","Fish & Awkward","R U R' U' R' F R2 U R' U' F'"],
  ["10","Fish & Awkward","R U R' U R' F R F' R U2 R'"],
  ["11","Lightning & Hooks","r' R2 U R' U R U2 R' U M'"],
  ["12","Lightning & Hooks","r R2 U' R U' R' U2 R U' M"],
  ["13","Line & L Shapes","F U R U' R2 F' R U R U' R'"],
  ["14","Line & L Shapes","R' F R U R' F' R F U' F'"],
  ["15","Line & L Shapes","l' U' l L' U' L U l' U l"],
  ["16","Line & L Shapes","r U r' R U R' U' r U' r'"],
  ["17","Dot Patterns","F R' F' R U S' R U' R' S"],
  ["18","Dot Patterns","r U R' U R U2 r' r' U' R U' R' U2 r"],
  ["19","Dot Patterns","S' R U R' S U' R' F R F'"],
  ["20","Dot Patterns","S R' U' R U R U R U' R' S'"],
  ["21","Cross Solved","R U R' U R U' R' U R U2 R'"],
  ["22","Cross Solved","R U2 R2 U' R2 U' R2 U2 R"],
  ["23","Cross Solved","R2 D R' U2 R D' R' U2 R'"],
  ["24","Cross Solved","R U R D R' U' R D' R2"],
  ["25","Cross Solved","R2 D' R U' R' D R U R"],
  ["26","Cross Solved","R U2 R' U' R U' R'"],
  ["27","Cross Solved","R U R' U R U2 R'"],
  ["28","Block & Edge Setup","r U R' U' M U R U' R'"],
  ["29","Fish & Awkward","r2 D' r U r' D r2 U' r' U' r"],
  ["30","Fish & Awkward","F U R U2 R' U' R U2 R' U' F'"],
  ["31","Small Patterns","R' U' F U R U' R' F' R"],
  ["32","Small Patterns","S R U R' U' R' F R f'"],
  ["33","Small Patterns","R U R' U' R' F R F'"],
  ["34","Small Patterns","f R f' U' r' U' R U M'"],
  ["35","Fish & Awkward","R U2 R2' F R F' R U2 R'"],
  ["36","Small Patterns","L' U' L U' L' U L U r U' r' F"],
  ["37","Fish & Awkward","F R' F' R U R U' R'"],
  ["38","Small Patterns","R U R' U R U' R' U' R' F R F'"],
  ["39","Lightning & Hooks","f' r U r' U' r' F r S"],
  ["40","Lightning & Hooks","f R' F' R U R U' R' S'"],
  ["41","Fish & Awkward","R U R' U R U2 R' F R U R' U' F'"],
  ["42","Fish & Awkward","R' U' R U' R' U2 R F R U R' U' F'"],
  ["43","Small Patterns","R' U' F' U F R"],
  ["44","Small Patterns","F U R U' R' F'"],
  ["45","Small Patterns","F R U R' U' F'"],
  ["46","Small Patterns","R' U' R' F R F' U R"],
  ["47","Lightning & Hooks","F R' F' R U2 R U' R' U R U2 R'"],
  ["48","Lightning & Hooks","F R U R' U' R U R' U' F'"],
  ["49","Lightning & Hooks","r U' r2' U r2 U r2' U' r"],
  ["50","Lightning & Hooks","r' U r2 U' r2' U' r2 U r'"],
  ["51","Line & L Shapes","F U R U' R' U R U' R' F'"],
  ["52","Line & L Shapes","R' F' U' F U' R U R' U R"],
  ["53","Lightning & Hooks","r' U' R U' R' U R U' R' U2 r"],
  ["54","Lightning & Hooks","r U R' U R U' R' U R U2 r'"],
  ["55","Line & L Shapes","R' F R U R U' R2 F' R2 U' R' U R U R'"],
  ["56","Line & L Shapes","r U r' U R U' R' U R U' R' r U' r'"],
  ["57","Block & Edge Setup","R U R' U' M' U R U' r'"]
];

export const PLL_FORMULAS = [
  ["Aa","Corners Only","x R' U R' D2 R U' R' D2 R2 x'"],
  ["Ab","Corners Only","x R2 D2 R U R' D2 R U' R x'"],
  ["E","Corners Only","x' R U' R' D R U R' D' R U R' D R U' R' D' x"],
  ["F","Adjacent Swap","R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"],
  ["Ga","G Perms","R2 U R' U R' U' R U' R2 D U' R' U R D'"],
  ["Gb","G Perms","D R' U' R U D' R2 U R' U R U' R U' R2"],
  ["Gc","G Perms","D R2 U' R U' R U R' U R2 D' U R U' R'"],
  ["Gd","G Perms","R U R' U' D R2 U' R U' R' U R' U R2 D'"],
  ["H","Edges Only","M2 U' M2 U2 M2 U' M2"],
  ["Ja","Adjacent Swap","x R2 F R F' R U2 r' U r U2 x'"],
  ["Jb","Adjacent Swap","R U R' F' R U R' U' R' F R2 U' R'"],
  ["Na","Diagonal Swap","R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"],
  ["Nb","Diagonal Swap","R' U R U' R' F' U' F R U R' U' R U' f R f'"],
  ["Ra","Adjacent Swap","R U' R' U' R U R D R' U' R D' R' U2 R'"],
  ["Rb","Adjacent Swap","R' U2 R U2 R' F R U R' U' R' F' R2"],
  ["T","Adjacent Swap","R U R' U' R' F R2 U' R' U' R U R' F'"],
  ["Ua","Edges Only","R U R' U R' U' R2 U' R' U R' U R"],
  ["Ub","Edges Only","R' U R' U' R' U' R' U R U R2"],
  ["V","Diagonal Swap","R' U R' U' R D' R' D R' U D' R2 U' R2 D R2"],
  ["Y","Diagonal Swap","F R U' R' U' R U R' F' R U R' U' R' F R F'"],
  ["Z","Edges Only","M' U' M2 U' M2 U' M' U2 M2"]
];
