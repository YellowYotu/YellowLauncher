#pragma once
#include <filesystem>
#include <functional>
#include <string>
namespace fs=std::filesystem;
using std::string;
using std::wstring;
using Send=std::function<void(string)>;
wstring wide(const string&);
string utf(const wstring&);
fs::path home();
void handle(string request, Send send);
